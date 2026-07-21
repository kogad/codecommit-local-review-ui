# PR 画面の GitHub 風タブ化（Conversation / Commits / Files changed）

## Context

PR 詳細画面（`app/repos/[repo]/pulls/[prId]/page.tsx`）は現在すべてを1ページに縦積みしている（ヘッダー → 差分ツールバー〈全体差分↔コミット単位トグル〉→ 差分カード → 会話 → Merge）。GitHub のように **Conversation / Commits / Files changed のタブ**へ再編し、見通しを良くする。これは後続の「複数行コメント（範囲を参照する会話ユニット表示）」（別スペック）の土台にもなる。

このタブ化は主に既存要素の**再配置（構造変更）**。データ取得・コメント投稿・Merge・差分描画などの能力は保持する。唯一の小さな振る舞い追加は「Commits タブをコミット一覧化」（現状のドロップダウン＋前後ボタンの置換）。

## 確定事項（ユーザー合意済み）

1. **ルーティング**: URL クエリ `?tab=conversation|commits|files`。共有・ブックマーク・ブラウザ戻る・リロード復元に対応。ネストルートは使わない（単一ページ＋クエリ）。
2. **既定タブ**: `conversation`（GitHub 準拠）。不正・未指定値は `conversation` にフォールバック。
3. **Commits タブ**: コミット**一覧**表示。クリックで `?tab=commits&commit=<sha>` に遷移し、そのコミットの差分（読取専用）を表示。`commit` 無しは一覧。
4. **ApprovalBar は据え置き**（`PrHeader` 内、共有ヘッダー）。**MergeBar は Conversation タブへ移動**。

## Next.js 16 の制約（実装前に docs 確認済み）

- `useSearchParams` は Client Component 専用フック（本ページは既に `"use client"`）。
- **本番ビルドの落とし穴**: 静的プリレンダリングされるページで `useSearchParams` を使う Client Component は `<Suspense>` 境界で囲まないと `pnpm build` が「Missing Suspense boundary with useSearchParams」で失敗する（dev では通る）。→ `useSearchParams` を呼ぶコンポーネントを `<Suspense fallback>` で囲む。**検証で `pnpm build` を必ず実行**。
- タブ/コミット遷移は `<Link href="?tab=...">`（＝ history push、戻る対応）で行う。読取は `useSearchParams`。
- ドキュメント: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md`。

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

### 状態・ロジック対応（既存を再利用）
- `commentable = (activeTab === "files")`（現: `selectedCommit === null`）。
- 選択コミットは `?commit=` 駆動（現 `selectedCommit` state を置換）。
- `mode`（Unified/Split）／`collapsed`／`fetchDifferences`／`fetchDiffBetween`／`fetchComments`／`allDiffQ` は流用。
- `diff-toolbar` の overall↔by-commit トグルは撤去。

### コンポーネント構成（`page.tsx` 250行の肥大を解消）
- 純関数 `src/client/prTabs.ts`: `type Tab`, `TABS`, `parseTab(value: string | null): Tab`（＋必要なら `tabParam`）。→ `prTabs.test.ts`（node）。
- `src/client/PrTabs.tsx`: タブバー（`<Link>` ＋カウント）。
- `src/client/ConversationTab.tsx` / `CommitsTab.tsx` / `FilesChangedTab.tsx`: 各パネル。
- `page.tsx`: `<Suspense>` 境界＋データ取得＋アクティブタブに応じたパネル描画。`useSearchParams` は Suspense 内で。

### テスト方針（リポの流儀）
- **純ロジックは TDD**: `parseTab`（既定 / 有効値 / 不正値→既定）。
- **タブ描画・URL 同期・戻る・コミット一覧クリック・コメント投稿継続・Merge** は **Playwright MCP で E2E**。加えて `pnpm build`（Suspense 検証）・typecheck・lint・fmt。

## 実装順（Tidy First：構造→振る舞い、小コミット。各段で test/lint/fmt 緑）

1. **[behavioral]** `prTabs.ts` を TDD（`parseTab` ＋ `TABS`）。独立・純粋。
2. **[structural]** `ConversationTab` / `FilesChangedTab` / `CommitsTab`（現状の overall / 現状の by-commit を内包）を**抽出**。`page.tsx` はこれまで通り縦積みで描画（挙動不変）。Playwright で従来動作を確認。
3. **[behavioral]** タブバー（`PrTabs`）＋ `?tab=` 配線を導入し、アクティブパネルのみ表示。`MergeBar` を Conversation へ移動。overall/by-commit トグル撤去。`useSearchParams` を `<Suspense>` で保護。`pnpm build` 確認。
4. **[behavioral]** Commits タブをコミット**一覧**化（`?commit=` でその差分／一覧へ戻る）。ドロップダウン撤去。

## 検証（エンドツーエンド）
dev server（port 3001 / repo `local-review-ui-test` / PR #1 / profile `personal`）で Playwright MCP:
1. PR を開くと既定 `?tab=conversation`（会話＋Merge が見える）。
2. `?tab=files` でファイルツリー＋差分が見え、**行コメント投稿が従来通り**動く（回帰）。
3. `?tab=commits` で一覧、コミット行クリックで `?commit=<sha>` の差分（読取専用）、一覧へ戻れる。
4. ブラウザ戻る／リロードでタブ・選択コミットが復元。
5. `pnpm build` が Suspense エラーなく通る。
