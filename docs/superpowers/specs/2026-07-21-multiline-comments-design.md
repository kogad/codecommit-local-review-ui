# 複数行コメント（範囲）＋ Conversation 集約・スニペット

## Context

GitHub のように**行範囲へコメント**したい（元の要望）。CodeCommit のコメント `Location` は行番号を1つしか持てず、データは CodeCommit だけに保存する制約がある。よって範囲は**コメント本文にマーカーとして埋め込む**（全ツールで読める唯一の共有手段）。

この会話で確定した前提の変更：
- **行の再ハイライトは廃止**。差分ライブラリ `@git-diff-view` 0.1.6 の `setPreselectedLines` は「1側につき1範囲（min..max）」しか塗れず、複数コメントで範囲がマージされ誤コメント生成のリスクがある（codex が core/multiSelect/visual.ts で実証）。→ 塗る代わりに**本文マーカーを解析してバッジ `📌 L10–L15` を表示**（生マーカー行は表示から除去）。
- **選択操作**はライブラリ標準のドラッグ選択（`DiffViewWithMultiSelect`）を使う（compose 時のみ。永続ハイライトには使わない）。
- GitHub の Conversation タブに寄せ、**Conversation タブに全レビュースレッドを集約し、各スレッドに範囲のコードスニペットを引用表示**する（P1 でタブができたので自然に置ける）。

## codex レビュー反映（approve-with-changes）
- **1a 堅牢化済み**：`parseRangeMarker` は `Number.isSafeInteger` かつ `start<end` を要求（桁あふれ・単一行マーカーを排除）。`stripRangeMarker` はマーカー直後の1空行だけ除去（本文の余分な空行は保持）。
- **UI 表示の入口は `threadRangeMarker(thread)`**：root を `inReplyTo` 無しで探し、マーカーの `end===location.filePosition`・`side===relativeFileVersion` を検証してから返す（誤検出防止）。`ThreadBlock`/Conversation は raw parse でなくこれを使う。
- **フェーズ2の確定**：スニペットは**スレッド自身の `beforeCommitId`/`afterCommitId`** を使う（無ければ現 PR 対にフォールバック）。**遅延ロード（"Show code" で展開）＋表示行数上限＋範囲超過/CRLF `\r` の処理**。Conversation カウントは**全スレッド数**に変更し empty-state も更新。範囲ラベルは二重表示しない（path は Conversation 側、範囲バッジは `ThreadBlock` 側）。
- **検証は Playwright MCP のブラウザ操作（手動 E2E）**：リポに Playwright 依存/設定は無い。純ロジックのみ Vitest。

## 保存フォーマット（確定）

範囲コメントは終端行にアンカーした単一行コメント＋本文先頭のマーカー：
`> 📌 **L{start}–L{end}** ({side})\n\n`（`side`=`new`(AFTER)/`old`(BEFORE)、`–`=en-dash U+2013）。**start===end（単一行）ならマーカーなし**＝従来と完全一致。サーバ/API/SDK 変更なし（`location.filePosition=終端行` で既存の postComment を素通り）。

## フェーズ1（コア）：ドラッグ選択＋マーカー＋バッジ

### 1a. 純粋モジュール `src/shared/comment-range.ts`（TDD）
```ts
export type RangeSide = "new" | "old";
export type RangeMarker = { start: number; end: number; side: RangeSide };
export function formatRangeMarker(m: RangeMarker): string;            // `> 📌 **L{s}–L{e}** ({side})\n\n`
export function prependRangeMarker(content: string, m: RangeMarker): string; // start===end は content をそのまま
export function parseRangeMarker(content: string): RangeMarker | null;       // 1行目完全一致
export function stripRangeMarker(content: string): string;           // マーカー行（と続く空行）を除いた本文
```
- パース正規表現（codex 指摘で堅牢化）：先頭空白/CRLF 許容、入力は `- – —` 許容、**1行目で終端**（`(?:\r?\n|$)`）、`1<=start<=end` を検証：
  `/^[ \t]*>[ \t]*📌[ \t]*\*\*L(\d+)[ \t]*[–—-][ \t]*L(\d+)\*\*[ \t]*\((new|old)\)[ \t]*(?:\r?\n|$)/`
- **Red** `comment-range.test.ts`：正準一致 / new・old 往復 / prepend で本文保持 / 単一行はマーカーなし & parse=null / 平文→null / 複数行本文 / CRLF・先頭空白・ハイフン許容 / 不正形（終端欠落・非数値・start>end・不正 side・2行目のマーカー）→null / stripRangeMarker が本文のみ返す。

### 1b. `draftKey.inlineRange`（TDD）
`src/client/drafts.ts` に追加（既存 `inline` は不変、判別子 `"inline-range"`、start+end を含める）。`drafts.test.ts` で安定性・非衝突・encode を検証。

### 1c. i18n `comment.atRange`
`messages.ts` の en/ja 両方に追加：EN `"Comment on {path} : {version} lines {start}–{end}"` / JA `"{path} : {version} {start}〜{end}行目にコメント"`。

### 1d. `GitHubDiff.tsx`：ドラッグ選択有効化
- `DiffView` → `DiffViewWithMultiSelect` に差し替え。`renderWidgetLine` は `{ fromLineNumber, lineNumber, side, onClose }` を受ける（`lineNumber`=終端=アンカー、`fromLineNumber`=始端）。`enableMultiSelect={commentable}`。
- `onAddWidgetClick` は不要（start/end は renderWidgetLine で足りる）。**`setPreselectedLines` は使わない**（再ハイライト廃止）。
- 注意：`DiffViewWithMultiSelect` は `renderWidgetLine`/`onAddWidgetClick` を object-arg で再定義（P1 と無関係）。CSS は既存 `diff-view.css` に同梱で追加不要。

### 1e. `InlineCommentForm`：範囲対応
- props に `fromLine`, `side: RangeSide` 追加。`start=min(fromLine,lineNumber)`, `end=max(...)`, `isRange=start!==end`。
- draftKey：`isRange ? draftKey.inlineRange(...,start,end) : draftKey.inline(...,lineNumber)`。
- submit 本文：`prependRangeMarker(v, {start,end,side})`（単一行は no-op）。location は `filePosition=lineNumber(終端)`、version 不変。
- ヘッダーラベル：`isRange ? t("comment.atRange",{...}) : t("comment.at",{...})`。

### 1f. バッジ表示（inline＆Conversation 共通）：`ThreadBlock`
- root コメント（`comments[0]`）の content を `parseRangeMarker` で解析。あれば：
  - スレッド上部にバッジ `📌 L{start}–L{end} ({side})` を表示。
  - root コメントの表示は `stripRangeMarker(content)` で**マーカー行を除去**（生 `> 📌 ...` を見せない）。返信はそのまま。
- マーカーが無ければ従来通り。`ThreadBlock` は inline（`GitHubDiff`）と Conversation の双方が使うので一箇所で両画面に効く。

**フェーズ1 検証**：Playwright で Files changed の new/old 側の範囲選択→投稿→POST body が `> 📌 **L{s}–L{e}** (new)` 始まり・`location.filePosition=終端`、単一行はマーカーなし、リロード後にバッジ表示（生マーカー非表示）。

## フェーズ2：Conversation 集約＋スニペット

### 2a. スニペット部品 `src/client/RangeSnippet.tsx`
- props: `{ repo, prId, path, side: RangeSide, start, end, beforeCommit, afterCommit }`。
- `commit = side==="new" ? afterCommit : beforeCommit`。`useQuery(["file", repo, prId, path, commit])`（**既存 DiffFileCard と同じキーでキャッシュ共有**、`fetchFile`）。
- text なら `content.split("\n").slice(start-1, end)` を行番号付きで表示。binary/too-large/loading/error はコンパクトな注記。

### 2b. `ConversationSection`：全レビュースレッド集約
- 現在は general＋orphan のみ。変更：**location 付きスレッドも集約表示**（GitHub Conversation 相当）。各 located スレッドに：
  - ヘッダー `📌 {path} L{start}–L{end} ({side})`（範囲）／ 単一行は `{path}:{line}`。
  - `RangeSnippet`（範囲 or 単一行＝1行）。
  - `ThreadBlock`（1f のマーカー除去＋バッジ込み）。
  - 範囲の算出：`parseRangeMarker(comments[0].content)` があればそれ、無ければ単一行（`{start:filePosition,end:filePosition, side: relativeFileVersion==='AFTER'?'new':'old'}`）。
- general（location 無し）スレッドは従来通りスニペット無し。
- Files changed のインライン表示は維持（同じコメントが Files=インライン / Conversation=スニペット の2面で見える＝GitHub と同じ、タブが分離するので画面上の二重表示は無い）。
- カウント（P1）：Conversation タブは全 located＋general になるので、`counts.conversation` を全スレッド数に更新（表示と一致させる）。

**注意（codex 指摘予定の点を先回り）**：Conversation が既定タブのため、located コメントが多い PR では初期表示で複数の `fetchFile` が走る。キャッシュ共有で緩和されるが、必要ならスニペットを遅延/折り畳みに。フェーズ2着手時に判断。

## テスト方針（リポの流儀）
- **純ロジックは TDD**：`comment-range.ts`（format/parse/prepend/strip）、`draftKey.inlineRange`。i18n はコンパイラ保証。
- **コンポーネント結線（GitHubDiff/InlineCommentForm/ThreadBlock/RangeSnippet/ConversationSection）は Playwright で E2E**（本リポは node/純ロジックテストのみ）。加えて `pnpm exec tsc --noEmit`・`pnpm build`・`pnpm lint`・`pnpm fmt`。

## 変更ファイル
- 新規：`src/shared/comment-range.ts`(+test)、`src/client/RangeSnippet.tsx`
- 変更：`src/client/GitHubDiff.tsx`（ライブラリ差替・範囲フォーム）、`src/client/ThreadBlock.tsx`（バッジ＋マーカー除去）、`src/client/ConversationSection.tsx`（集約＋スニペット）、`src/client/drafts.ts`(+test)、`src/client/i18n/messages.ts`、必要なら `app/repos/.../page.tsx`（Conversation カウント）
- サーバ側は変更なし
