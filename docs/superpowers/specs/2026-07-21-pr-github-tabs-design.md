# PR 画面の GitHub 風タブ化（Conversation / Commits / Files changed）

## Context

PR 詳細画面（`app/repos/[repo]/pulls/[prId]/page.tsx`）は現在すべてを1ページに縦積みしている（ヘッダー → 差分ツールバー〈全体差分↔コミット単位トグル〉→ 差分カード → 会話 → Merge）。GitHub のように **Conversation / Commits / Files changed のタブ**へ再編し、見通しを良くする。これは後続の「複数行コメント（範囲を参照する会話ユニット表示）」（別スペック）の土台にもなる。

このタブ化は主に既存要素の**再配置（構造変更）**。データ取得・コメント投稿・Merge・差分描画などの能力は保持する。唯一の小さな振る舞い追加は「Commits タブをコミット一覧化」（現状のドロップダウン＋前後ボタンの置換）。

## 確定事項（ユーザー合意済み）

1. **ルーティング**: URL クエリ `?tab=conversation|commits|files`。共有・ブックマーク・ブラウザ戻る・リロード復元に対応。ネストルートは使わない（単一ページ＋クエリ）。
2. **既定タブ**: `conversation`（GitHub 準拠）。不正・未指定値は `conversation` にフォールバック。
3. **Commits タブ**: コミット**一覧**表示。クリックで `?tab=commits&commit=<sha>` に遷移し、そのコミットの差分（読取専用）を表示。`commit` 無しは一覧。
4. **ApprovalBar は据え置き**（`PrHeader` 内、共有ヘッダー）。**MergeBar は Conversation タブへ移動**。

## Next.js 16 の制約（実装前に docs 確認済み・codex レビューで訂正）

- `useSearchParams` は Client Component 専用フック（本ページは既に `"use client"`）。
- **Suspense 境界は本ルートでは不要**。`useSearchParams` の Suspense 要件は「静的プリレンダリングされるページ」の話。本ルートは `[repo]`/`[prId]` 動的セグメントを持ち `generateStaticParams` も Cache Components も無いため**リクエスト時に動的レンダリング**され、`useSearchParams` は初期サーバレンダリングでも利用可能（`use-search-params.md:184`）。→ `<Suspense>` ラッパは追加しない。ただし退行検知として**検証で `pnpm build` を実行**する。
- タブ/コミット遷移は `<Link href="?tab=..." scroll={false}>`（＝ history push、戻る対応。`scroll={false}` でタブ切替時のスクロール飛びを防ぐ）。読取は `useSearchParams`。
- **`<Link>` が Page を remount して page-level state（mode/collapsed 等）をリセットするかは不確実**（v16 は searchParams を Page のキャッシュキーに含む）。→ **Playwright で実測**。remount して state が失われるなら、`window.history.pushState(null, "", "?tab=...")`（Next16 は `useSearchParams`・戻る・リロードなしと統合。`linking-and-navigating.md:341`）へ切替える。まず `<Link>` で試す。
- ドキュメント: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md`、`.../02-components/link.md`、`.../01-getting-started/04-linking-and-navigating.md`。

## 設計

### タブバー（`PrHeader` の下、共有）
`Conversation` ｜ `Commits` ｜ `Files changed`。各タブにカウント（コメント数／コミット数／ファイル数）。アクティブは `?tab=`。各タブは `<Link>`。

### Conversation タブ（既定）
- `ConversationSection`（PR全体コメント＋orphan スレッド＋投稿フォーム。現状のまま）。
- 末尾に `MergeBar`（差分カラムから移動）。
- ※全レビュースレッドの会話ユニット集約は後続スペック（P2）の範囲。ここでは変えない。

### Commits タブ
- コミット一覧（短SHA・件名〈先頭行〉・author・日時、新しい順）。データは既存 `fetchPrCommits`。
- 行クリック → `?tab=commits&commit=<sha>`。選択時はそのコミットの差分（`fetchDiffBetween(parentId, commitId)`、読取専用、既存 `DiffFileCard`）＋「← 一覧へ」リンク。
- 現状の `diff-toolbar` 内ドロップダウン＋前後ボタンは**撤去**。

### Files changed タブ
- 全体差分（`fetchDifferences`、コメント可）。ファイルツリー nav ＋ Unified/Split ＋ Collapse-all ＋ `DiffFileCard` 群。現状の「全体差分」表示を抽出。

### 状態・ロジック対応（既存を再利用・codex 指摘反映）
- **`commentable` はパネルごとに literal で渡す**：Files changed の `DiffPanel` は `commentable={true}`、commit 詳細の `DiffPanel` は `commentable={false}`。タブ判定に依存させない（コメント作成は `GitHubDiff` の `commentable` が直接制御するため事故防止）。
- 選択コミットは `?commit=` 駆動（現 `selectedCommit` state を置換）。
- **overall と commit の差分クエリを分離**：overall は `["diffs", repo, prId, "all"]`（Conversation の PR全体コメント投稿＋Files changed が共用、1 observer）、commit は SHA キーの別クエリ。現在の多重化クエリ関数は撤去。
- **`?commit=` の異常系を明示**：コミット一覧が未ロード→ローディング表示。ロード後に不明 SHA→一覧（または not-found）表示。**PR 全体差分をそのコミットとして絶対に見せない**。
- `threads` は Files changed のみに渡す（inline 表示・返信を維持）。commit 詳細には渡さない（現状同様 read-only）。
- `mode`（Unified/Split）／`collapsed` は page-level に保持（remount しない限りタブ横断で維持）。remount 検証は上記の通り Playwright で。
- **loading/error はタブ単位**：差分クエリの失敗が Conversation/Merge を巻き込まないよう、各タブが独立の loading/error を持つ。
- `diff-toolbar` の overall↔by-commit トグル・ドロップダウン・前後ナビは撤去。
- **MergeBar の未保存 state（strategy/message）はタブ離脱で失われる**（条件付きレンダリングで unmount。Conversation は既定タブなので影響小）。v1 では ephemeral として許容し、受入基準に明記。

### コンポーネント構成（`page.tsx` 250行の肥大を解消）
- 純関数 `src/client/prTabs.ts`: `type Tab`, `TABS`, `parseTab(value: string | null): Tab`（＋必要なら `tabParam`）。→ `prTabs.test.ts`（node）。
- `src/client/PrTabs.tsx`: タブバー（`<Link>` ＋カウント）。
- `src/client/ConversationTab.tsx` / `CommitsTab.tsx` / `FilesChangedTab.tsx`: 各パネル。
- `page.tsx`: `<Suspense>` 境界＋データ取得＋アクティブタブに応じたパネル描画。`useSearchParams` は Suspense 内で。

### テスト方針（リポの流儀）
- **純ロジックは TDD**: `parseTab`（既定 / 有効値 / 不正値→既定）。
- **タブ描画・URL 同期・戻る・コミット一覧クリック・コメント投稿継続・Merge** は **Playwright MCP で E2E**。加えて `pnpm build`（Suspense 検証）・typecheck・lint・fmt。

## 実装順（Tidy First：構造→振る舞い、小コミット。各段で test/lint/fmt 緑。codex 推奨シーケンス）

1. **[behavioral]** `prTabs.ts` を TDD（`parseTab` ＋ `TABS`）。独立・純粋。**（完了）**
2. **[structural]** 共有 `DiffPanel`（ファイルツリー＋モード/折畳ツールバー＋`DiffFileCard` 列）だけを `page.tsx` から**抽出**。現状の overall/by-commit セレクタと全挙動を保持（＝真に behavior-preserving な唯一の構造チェックポイント。3つのタブを「そのまま縦積み抽出」はできないため、共有差分レンダラのみ抽出する）。Playwright で従来動作確認。
3. **[behavioral]** **1つのまとまった振る舞い変更**として：`PrTabs` バー＋`?tab=`/`?commit=` の URL 状態、Conversation タブ（`ConversationSection`＋`MergeBar`）、Commits タブ（一覧＋クリックで `DiffPanel` 詳細）、Files changed タブ（`DiffPanel` overall）を導入。旧セレクタ/トグル撤去。literal `commentable`。タブ単位 loading/error。`?commit=` 異常系処理。overall/commit クエリ分離。`<Link scroll={false}>`。人工的な中間 UI を作らない。
4. **[structural・任意]** `page.tsx` がなお読みにくければ `ConversationTab`/`CommitsTab`/`FilesChangedTab` の意味的抽出を後追いで。

## 受入基準の但し書き（codex 指摘）
- **v1 の Conversation タブは PR全体コメント＋orphan スレッドのみ**。inline スレッドは Files changed に留まる（GitHub の Conversation のような全レビュー集約は後続スペック P2 で）。ラベルの過剰約束を避け、ここに明記。
- タブのカウント（コメント数/コミット数/ファイル数）は既に取得済みのデータから算出（`commitsQ`/`commentsQ`/overall diff）。「コメント数」＝スレッド数と定義。未ロード時はプレースホルダ可。

## 検証（エンドツーエンド）
静的検証: `pnpm exec tsc --noEmit`（`typecheck` script は無い）・`pnpm build`（動的レンダリング確認）・`pnpm test`・`pnpm lint`・`pnpm fmt`。

dev server（port 3001 / repo `local-review-ui-test` / PR #1 / profile `personal`）で Playwright MCP:
1. PR を開くと既定で Conversation がアクティブ（`tab` 未指定でも会話＋Merge が見える。URL 書換はしない）。
2. `?tab=files` でファイルツリー＋差分が見え、**行コメント投稿が従来通り**動く（回帰）。
3. `?tab=commits` で一覧、コミット行クリックで `?commit=<sha>` の差分（読取専用）、一覧へ戻れる。不明 SHA で PR 全体差分が出ないこと。
4. ブラウザ戻る／リロードでタブ・選択コミットが復元。
5. **タブ切替で mode/collapsed が維持されるか実測**（維持されない＝Page remount なら `window.history.pushState` へ切替）。ネットワーク再取得の有無も観察。
6. 差分エンドポイントを壊しても Conversation/Merge が生きている（タブ単位 error）。

### 検証結果（2026-07-21、Playwright / port 3001 / PR #1）
- 既定 Conversation・Files（ツリー＋差分＋インラインコメント）・Commits（一覧→読取専用詳細、当該コミット差分のみ）・戻るリンク・ディープリンク/ブラウザ戻る：**すべて OK**。
- **mode（Split）はタブ往復後も保持** → `<Link>` は Page を remount しない。**`window.history.pushState` への切替は不要**。
- 不明 `?commit=` SHA は not-found を表示し PR 全体差分を誤表示しない：**OK**。
- コンソールエラー 0（既存の無害な警告 `not support current lang: mod yet` のみ）。
- `pnpm build` は `/repos/[repo]/pulls/[prId]` を `ƒ Dynamic` として通過（Suspense 不要を実証）。
