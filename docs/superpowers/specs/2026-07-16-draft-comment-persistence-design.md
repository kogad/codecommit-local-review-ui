# 設計: レビュー中のコメント下書きをリロードで失わない

- 日付: 2026-07-16
- 対象: `codecommit-local-review-ui`

## 目的 / 要件

レビュー中にページをリロード（あるいはタブの誤クローズ・ブラウザ再起動・クラッシュ）しても、**書きかけ（未送信）のコメント本文**が消えないようにする。

- 対象は **未送信の下書きテキストのみ**。送信済みコメントは CodeCommit に保存済みで再取得されるため対象外。
- 保存先は **`localStorage`**（リロードに限らず永続。送信成功時にキー単位で消去）。
- 「どの行にコメント欄を開いていたか」等の**表示状態の復元はスコープ外**（今回は下書き本文のみ）。

## 現状（下書きが揮発する3か所, いずれも React `useState`）

| # | 場所 | ファイル | 送信 | 現状のクリア時点 |
|---|------|----------|------|------------------|
| 1 | 行インライン新規コメント欄 | `src/client/GitHubDiff.tsx` `InlineCommentForm` | `postComment`(location付き) | 成功時のみ（onSuccess→onClose） |
| 2 | スレッド返信欄 | `src/client/ThreadBlock.tsx` | 親の `postReply` | **送信直後に即クリア**（`onReply(v); setText("")`） |
| 3 | PR全体コメント新規欄 | `src/client/ConversationSection.tsx` | `postComment` | **送信直後に即クリア**（`general.mutate(v); setText("")`） |

`ThreadBlock` は汎用部品で、`GitHubDiff` / `DiffFileCard`（差分描画不可時のフォールバック）/ `ConversationSection`（general・orphan）の複数箇所から再利用される。

既存の永続化の型: `src/client/i18n/I18nProvider.tsx` と `src/client/useSystemTheme.ts` は「SSR は既定値 → マウント後の `useEffect` で `window.localStorage` から復元 → setter で書き込み」。
テスト環境は Vitest `environment: "node"`（jsdom なし）。純粋ロジックはテスト、React コンポーネント/フックはテストしない方針（`fileAnchor.ts` は純粋でテスト、コンポーネントはテスト無し）。

## 設計

### モジュール構成

- **`src/client/drafts.ts`（純粋・テスト対象, React/window 非依存）**
  - 型 `DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">`（`localStorage` がそのまま満たす。独自 interface は作らない）。
  - キー生成 `draftKey`（下記「キー方式」参照）。
  - `loadDraft(storage, key): string` — 保存値を返す。未保存または **例外時は `""`**。
  - `saveDraft(storage, key, text): void` — `text` が空文字なら `removeItem`、非空なら `setItem`。**例外は握り潰す**（no-op）。
- **`src/client/useDraft.ts`（薄いフック・テスト無し, `"use client"`）**
  - 既存 `I18nProvider` / `useSystemTheme` と同型。
  - シグネチャ: `useDraft(key: string | null): { text, setText, clear }`。
  - `key` が `null`/空のときは **永続化せず素の `useState` として振る舞う**（下書きを保存しない）。
  - 挙動:
    - 初期値 `""`（SSR・初回レンダは空。ハイドレーション不整合なし）。
    - `useEffect`（`[key]` 依存）でマウント後に `loadDraft` して復元。
    - `setText(v)` ラッパ: **必ず先に React state を更新**してから `saveDraft`（ストレージ失敗で入力が壊れない）。
    - `clear()`: state を `""` にしてから `saveDraft(storage, key, "")`（= `removeItem`）。

### キー方式

全セグメントを `encodeURIComponent` して `:` で連結する。先頭に名前空間 `cc-review-draft` と schema version `v1` を付ける。

```
key = ["cc-review-draft", "v1", ...segments].map(encodeURIComponent).join(":")
```

| 種別 | segments | revision 依存 |
|------|----------|---------------|
| インライン新規 | `["inline", repo, prId, beforeCommit, afterCommit, filePath, relativeFileVersion, String(line)]`（`relativeFileVersion` は `"BEFORE"` / `"AFTER"`） | **依存する** |
| 返信 | `["reply", rootCommentId]` | 非依存 |
| PR全体 | `["conversation", repo, prId]` | 非依存 |

**revision 依存の原則**: キーが commit id を含むのは「ターゲットの同一性が revision に依存するとき」だけ。行位置に紐づくインラインコメントのみ `beforeCommit`/`afterCommit` を含める。返信（thread id で一意）と PR全体（行に紐づかない汎用文章）は revision 非依存とし、source 更新後も下書きを維持する。

- インラインにおける効果: 単なるリロードでは commit 対が不変 → キー一致で復元。source ブランチ更新で commit が変わると **旧下書きは復元されず**、誤った行への投稿を防ぐ（安全側に倒す）。

### ライフサイクル

- **保存**: `onChange` ごとに同期書き込み（データは小さく、`I18nProvider` と同様デバウンス不要）。
- **復元**: マウント時 `useEffect`。インライン欄は行を再度開いたときに復元（起動時に欄を自動で開くことはしない＝表示状態はスコープ外）。
- **消去（送信成功時のみ）**:
  - `InlineCommentForm`: `postComment` の `onSuccess` で `clear()` → `onClose()`。**Cancel では消さない**（再度その行を開けば下書きが戻る）。
  - `ConversationSection`（general）: `general.mutate(v, { onSuccess: () => clear() })`。楽観的即クリアは廃止。
  - `ThreadBlock`（返信）: `onReply` の戻り値を `Promise` に変更し、**resolve 後に `clear()`**（reject 時は下書きを残す）。親（4か所）は `reply.mutateAsync` を渡す。
- **送信中は textarea も `disabled`**: 送信中に追記された文字が成功時 `clear()` で消える事故を防ぐ（現状 button のみ disabled → textarea にも適用）。

### 配線（変更点まとめ）

- `InlineCommentForm`: `useState("")` → `useDraft(draftKey.inline(...))`。`onSuccess` で `clear()`。textarea を pending 中 disabled。
- `ThreadBlock`: 内部で `rootId = thread.comments[0]?.commentId` から `key = rootId ? draftKey.reply(rootId) : null` を生成し `useDraft(key)`。`onReply` を `(content) => Promise<unknown>` に変更、resolve で `clear()`。textarea を `disabled` に連動。
- `ThreadBlock` 呼び出し側（`GitHubDiff` / `DiffFileCard` / `ConversationSection` general・orphan）: `onReply` を `reply.mutateAsync(...)` を返す形に変更（4か所）。
- `ConversationSection`（general 欄）: `useState("")` → `useDraft(draftKey.conversation(repo, prId))`。`general.mutate(v, { onSuccess: () => clear() })`。textarea を pending 中 disabled。

## テスト（TDD, node 環境のまま）

`src/client/drafts.test.ts` を Red→Green で追加。フック・コンポーネントは既存方針どおり単体テストせず、最後に実アプリで動作確認。

- `draftKey`:
  - 同一入力で安定・別入力（別ファイル/別行/別version/別スレッド/別commit）で別キー。
  - 全セグメント encode: 区切り文字を含む `filePath`（例 `src/a:b.ts`）でも他キーと衝突しない・曖昧にならない。
  - インラインキーに `beforeCommit`/`afterCommit` が反映される（commit 対が変わると別キー）。
  - 名前空間 `cc-review-draft` と `v1` を含む。
- `saveDraft`: 非空は `setItem`、空文字は `removeItem`。
- `loadDraft`: 保存値を返す／未保存は `""`。
- ストレージ耐性: `getItem`/`setItem`/`removeItem` が throw する fake でも `loadDraft`（→`""`）/`saveDraft`（→no-op）が例外を投げない。

## 対応しない（既知の制限 / YAGNI）

- 表示状態（開いていた入力欄・折り畳み・選択中コミット）の復元はしない。
- localStorage の掃除UIは作らない（送信成功でキー単位に消去。未送信の下書きは意図的に残す）。
- 複数タブで同一 PR を開いた場合の下書き共有は考慮しない（稀・実害小）。
- source 更新で行番号がずれた場合、インライン下書きは復元されず storage に残る（`v1` prefix があるので将来まとめて破棄可能）。

## コミット計画（Tidy First: 構造と挙動を分離）

1. （behavioral）`drafts.ts` + `drafts.test.ts` 追加（純粋ロジック、まだ未配線）。
2. （behavioral）`useDraft.ts` 追加（まだ未配線）。
3. （behavioral）`InlineCommentForm` を `useDraft` 配線 + 成功時クリア + textarea disabled。
4. （structural）`ThreadBlock` の `onReply` を `(content) => Promise<unknown>` に広げ、呼び出し4か所を `reply.mutateAsync(...)` を返す形へ。この時点では `ThreadBlock` は従来どおり即クリアのまま（挙動不変。返り値の Promise は未使用だが unhandled rejection を避けるため呼び出し側で処理）。テストで挙動不変を確認してからコミット。
5. （behavioral）`ThreadBlock` を `useDraft` 配線 + `onReply` の resolve 後にのみ `clear()` + textarea disabled 連動。
6. （behavioral）`ConversationSection` general 欄を配線 + 成功時クリア + textarea disabled。

各ステップでテスト・lint・fmt がグリーンであることを確認してからコミットする。構造変更（step 4）と挙動変更（他）は別コミットに分ける（Tidy First）。
