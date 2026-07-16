# Draft Comment Persistence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** レビュー中にページをリロードしても、未送信のコメント下書き本文が消えないようにする（localStorage に退避、送信成功時に消去）。

**Architecture:** 純粋モジュール `drafts.ts`（キー生成 + storage 読み書き、例外安全）と薄いフック `useDraft.ts`（`I18nProvider` と同型: SSR 空 → `useEffect` 復元 → setter 書き込み）を新設。既存3つの下書き入力欄（インライン新規 / スレッド返信 / PR全体）を `useDraft` に配線し、送信が**成功したときだけ**下書きを消去する。

**Tech Stack:** TypeScript, React 19, Next.js (App Router), @tanstack/react-query, Vitest (node 環境), oxlint / oxfmt, pnpm。

**Spec:** `docs/superpowers/specs/2026-07-16-draft-comment-persistence-design.md`

---

## File Structure

- **Create `src/client/drafts.ts`** — 純粋ロジック（React/window 非依存）。キー生成 `draftKey`、`loadDraft`/`saveDraft`、型 `DraftStorage`。
- **Create `src/client/drafts.test.ts`** — 上記の単体テスト（node 環境）。
- **Create `src/client/useDraft.ts`** — `"use client"` フック。`drafts.ts` と `window.localStorage` を薄く結ぶ。
- **Modify `src/client/GitHubDiff.tsx`** — `InlineCommentForm` を `useDraft` 配線。renderExtendLine の `onReply` を `mutateAsync` 化。
- **Modify `src/client/ThreadBlock.tsx`** — `onReply` を Promise 化（構造）→ `useDraft` 配線 + 成功時クリア + textarea disabled（挙動）。
- **Modify `src/client/DiffFileCard.tsx`** — `onReply` を `mutateAsync` 化。
- **Modify `src/client/ConversationSection.tsx`** — general 欄を `useDraft` 配線 + 成功時クリア。ThreadBlock 2か所の `onReply` を `mutateAsync` 化。

各コミット前の「グリーン」の定義（プロジェクト方針）: `pnpm test`・`pnpm lint`・`pnpm fmt:check` がすべて成功。TSX を触るタスクは加えて `pnpm exec tsc` で型チェックする。

---

## Task 1: 純粋 drafts モジュール（TDD）

**Files:**
- Create: `src/client/drafts.ts`
- Test: `src/client/drafts.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`src/client/drafts.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { draftKey, loadDraft, saveDraft, type DraftStorage } from "./drafts";

function fakeStorage(): DraftStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function throwingStorage(): DraftStorage {
  return {
    getItem: () => {
      throw new Error("boom");
    },
    setItem: () => {
      throw new Error("boom");
    },
    removeItem: () => {
      throw new Error("boom");
    },
  };
}

describe("draftKey", () => {
  it("名前空間と schema version を含む", () => {
    const k = draftKey.conversation("repo", "1");
    expect(k).toContain("cc-review-draft");
    expect(k).toContain("v1");
  });

  it("同一入力で安定・別入力で別キー", () => {
    const a = draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 10);
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 10)).toBe(a);
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 11)).not.toBe(a); // 別行
    expect(draftKey.inline("repo", "1", "b", "a", "src/y.ts", "AFTER", 10)).not.toBe(a); // 別ファイル
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "BEFORE", 10)).not.toBe(a); // 別version
  });

  it("commit 対が変わると inline キーが変わる（誤投稿防止）", () => {
    const a = draftKey.inline("repo", "1", "b1", "a1", "src/x.ts", "AFTER", 10);
    const b = draftKey.inline("repo", "1", "b2", "a2", "src/x.ts", "AFTER", 10);
    expect(a).not.toBe(b);
  });

  it("区切り文字を含む値でもキーが衝突しない（全セグメント encode）", () => {
    expect(draftKey.conversation("a:b", "c")).not.toBe(draftKey.conversation("a", "b:c"));
  });

  it("生の区切り文字はキーに残らない", () => {
    const k = draftKey.inline("repo", "1", "b", "a", "src/a:b.ts", "AFTER", 10);
    expect(k).not.toContain("a:b.ts");
  });

  it("reply キーは root comment id で決まる", () => {
    expect(draftKey.reply("c1")).toBe(draftKey.reply("c1"));
    expect(draftKey.reply("c1")).not.toBe(draftKey.reply("c2"));
  });
});

describe("saveDraft / loadDraft", () => {
  it("非空を保存し読み出せる", () => {
    const s = fakeStorage();
    saveDraft(s, "k", "hello");
    expect(loadDraft(s, "k")).toBe("hello");
  });

  it("空文字はキーを削除する", () => {
    const s = fakeStorage();
    saveDraft(s, "k", "hello");
    saveDraft(s, "k", "");
    expect(s.map.has("k")).toBe(false);
    expect(loadDraft(s, "k")).toBe("");
  });

  it("未保存キーは空文字を返す", () => {
    expect(loadDraft(fakeStorage(), "missing")).toBe("");
  });

  it("storage が throw しても loadDraft は空文字を返す", () => {
    expect(loadDraft(throwingStorage(), "k")).toBe("");
  });

  it("storage が throw しても saveDraft は例外を投げない", () => {
    expect(() => saveDraft(throwingStorage(), "k", "x")).not.toThrow();
    expect(() => saveDraft(throwingStorage(), "k", "")).not.toThrow();
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `pnpm exec vitest run src/client/drafts.test.ts`
Expected: FAIL（`./drafts` が存在しない → import/解決エラー）

- [ ] **Step 3: 最小実装を書く**

`src/client/drafts.ts`:

```ts
// レビュー中の未送信コメント下書きを localStorage に退避するための純粋ロジック。
// React/window 非依存（テストは node 環境で fake storage を注入して行う）。

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const NAMESPACE = "cc-review-draft";
const VERSION = "v1";

// 全セグメントを encode して連結する。生の区切り文字（例: filePath 内の ":"）で
// キーが曖昧にならないようにするため。
function buildKey(segments: string[]): string {
  return [NAMESPACE, VERSION, ...segments].map(encodeURIComponent).join(":");
}

export const draftKey = {
  // インライン新規コメントは行位置に紐づくため commit 対を含める（revision 依存）。
  inline(
    repo: string,
    prId: string,
    beforeCommit: string,
    afterCommit: string,
    filePath: string,
    relativeFileVersion: string,
    line: number,
  ): string {
    return buildKey([
      "inline",
      repo,
      prId,
      beforeCommit,
      afterCommit,
      filePath,
      relativeFileVersion,
      String(line),
    ]);
  },
  // 返信は thread の root comment id で一意（revision 非依存）。
  reply(rootCommentId: string): string {
    return buildKey(["reply", rootCommentId]);
  },
  // PR全体コメントは行に紐づかない汎用文章（revision 非依存）。
  conversation(repo: string, prId: string): string {
    return buildKey(["conversation", repo, prId]);
  },
};

export function loadDraft(storage: DraftStorage, key: string): string {
  try {
    return storage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function saveDraft(storage: DraftStorage, key: string, text: string): void {
  try {
    if (text) storage.setItem(key, text);
    else storage.removeItem(key);
  } catch {
    // quota / private mode 等で throw し得る。下書き永続化は best-effort とし、
    // 入力・投稿を妨げない。
  }
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm exec vitest run src/client/drafts.test.ts`
Expected: PASS（全ケース）

- [ ] **Step 5: lint / fmt / 全テスト**

Run: `pnpm test && pnpm lint && pnpm fmt:check`
Expected: すべて成功（fmt で差分が出たら `pnpm fmt` を実行して再確認）

- [ ] **Step 6: コミット**

```bash
git add src/client/drafts.ts src/client/drafts.test.ts
git commit -m "feat: add pure draft-storage module (key builders + safe load/save)"
```

---

## Task 2: useDraft フック

**Files:**
- Create: `src/client/useDraft.ts`

（node 環境の単体テストは無し＝リポジトリ方針。純粋ロジックは Task 1 でテスト済み。型は `pnpm exec tsc` で確認。）

- [ ] **Step 1: 実装を書く**

`src/client/useDraft.ts`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { loadDraft, saveDraft, type DraftStorage } from "./drafts";

// window.localStorage を安全に取得（SSR や無効環境では null）。
function getStorage(): DraftStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

// key が null/空のときは永続化せず素の useState として振る舞う。
export function useDraft(key: string | null): {
  text: string;
  setText: (v: string) => void;
  clear: () => void;
} {
  const [text, setTextState] = useState("");

  // マウント後（および key 変更時）に復元。SSR/初回は空なのでハイドレーション不整合なし。
  useEffect(() => {
    if (!key) return;
    const storage = getStorage();
    if (storage) setTextState(loadDraft(storage, key));
  }, [key]);

  const setText = (v: string) => {
    setTextState(v); // React state を必ず先に更新（ストレージ失敗で入力が壊れない）
    if (!key) return;
    const storage = getStorage();
    if (storage) saveDraft(storage, key, v);
  };

  const clear = () => {
    setTextState("");
    if (!key) return;
    const storage = getStorage();
    if (storage) saveDraft(storage, key, "");
  };

  return { text, setText, clear };
}
```

- [ ] **Step 2: 型チェック / lint / fmt / テスト**

Run: `pnpm exec tsc && pnpm lint && pnpm fmt:check && pnpm test`
Expected: すべて成功

- [ ] **Step 3: コミット**

```bash
git add src/client/useDraft.ts
git commit -m "feat: add useDraft hook (localStorage-backed draft persistence)"
```

---

## Task 3: InlineCommentForm を配線（GitHubDiff.tsx）

**Files:**
- Modify: `src/client/GitHubDiff.tsx`（`InlineCommentForm`）

- [ ] **Step 1: import を追加し、未使用になる useState を削除**

`src/client/GitHubDiff.tsx` の import 群に追加:

```tsx
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
```

さらに React import から `useState` を削除する（置換後は InlineCommentForm 以外で未使用になり、`oxlint --deny-warnings` が失敗するため）。

```tsx
import { useMemo, useState, useEffect } from "react";
```

を

```tsx
import { useMemo, useEffect } from "react";
```

に変更。

- [ ] **Step 2: `InlineCommentForm` の状態を useDraft に置換**

`InlineCommentForm` 冒頭の

```tsx
  const [text, setText] = useState("");
  const { t } = useT();
```

を次に置換:

```tsx
  const { text, setText, clear } = useDraft(
    draftKey.inline(
      repo,
      prId,
      beforeCommit,
      afterCommit,
      filePath,
      relativeFileVersion,
      lineNumber,
    ),
  );
  const { t } = useT();
```

- [ ] **Step 3: 成功時に下書きを消去**

`mutation` の `onSuccess` を

```tsx
    onSuccess: () => {
      onPosted();
      onClose();
    },
```

から次に変更（クリアを先に）:

```tsx
    onSuccess: () => {
      clear();
      onPosted();
      onClose();
    },
```

- [ ] **Step 4: 送信中は textarea も disabled**

`InlineCommentForm` の textarea を

```tsx
      <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} />
```

から次に変更:

```tsx
      <textarea
        rows={2}
        value={text}
        disabled={mutation.isPending}
        onChange={(e) => setText(e.target.value)}
      />
```

- [ ] **Step 5: 型チェック / lint / fmt / テスト**

Run: `pnpm exec tsc && pnpm lint && pnpm fmt:check && pnpm test`
Expected: すべて成功

- [ ] **Step 6: コミット**

```bash
git add src/client/GitHubDiff.tsx
git commit -m "feat: persist inline comment drafts across reloads (clear on success)"
```

---

## Task 4: ThreadBlock の onReply を Promise 化（構造変更・挙動不変）

**Files:**
- Modify: `src/client/ThreadBlock.tsx`
- Modify: `src/client/GitHubDiff.tsx`（renderExtendLine の onReply）
- Modify: `src/client/DiffFileCard.tsx`（onReply）
- Modify: `src/client/ConversationSection.tsx`（general・orphan の onReply 2か所）

**この段階では下書き永続化は入れない。** `onReply` の型を Promise に広げ、呼び出し側を `mutateAsync` に変えるだけ（クリアは従来どおり送信直後）。

- [ ] **Step 1: ThreadBlock の onReply 型と submit を変更**

`src/client/ThreadBlock.tsx` の props 型:

```tsx
  onReply: (content: string) => void;
```

を

```tsx
  onReply: (content: string) => Promise<unknown>;
```

に変更。フォームの onSubmit:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            onReply(v);
            setText("");
          }
        }}
```

を次に変更（挙動は同じ＝即クリア。Promise の reject を握って unhandled rejection を防ぐだけ）:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            void onReply(v).catch(() => {});
            setText("");
          }
        }}
```

- [ ] **Step 2: GitHubDiff.tsx の renderExtendLine の onReply を mutateAsync 化**

`src/client/GitHubDiff.tsx` の renderExtendLine 内:

```tsx
              onReply={(content) => {
                const rootId = t.comments[0]?.commentId;
                if (rootId) reply.mutate({ inReplyTo: rootId, content });
              }}
```

を次に変更:

```tsx
              onReply={(content) => {
                const rootId = t.comments[0]?.commentId;
                return rootId
                  ? reply.mutateAsync({ inReplyTo: rootId, content })
                  : Promise.resolve();
              }}
```

- [ ] **Step 3: DiffFileCard.tsx の onReply を mutateAsync 化**

`src/client/DiffFileCard.tsx` の ThreadBlock:

```tsx
                  onReply={(content) => {
                    const rootId = th.comments[0]?.commentId;
                    if (rootId) reply.mutate({ inReplyTo: rootId, content });
                  }}
```

を次に変更:

```tsx
                  onReply={(content) => {
                    const rootId = th.comments[0]?.commentId;
                    return rootId
                      ? reply.mutateAsync({ inReplyTo: rootId, content })
                      : Promise.resolve();
                  }}
```

- [ ] **Step 4: ConversationSection.tsx の onReply 2か所を mutateAsync 化**

`src/client/ConversationSection.tsx` の generalThreads と orphanThreads、**両方**の ThreadBlock で:

```tsx
          onReply={(content) => {
            const rootId = th.comments[0]?.commentId;
            if (rootId) reply.mutate({ inReplyTo: rootId, content });
          }}
```

を次に変更（2か所とも同じ）:

```tsx
          onReply={(content) => {
            const rootId = th.comments[0]?.commentId;
            return rootId
              ? reply.mutateAsync({ inReplyTo: rootId, content })
              : Promise.resolve();
          }}
```

- [ ] **Step 5: 型チェック / lint / fmt / テスト**

Run: `pnpm exec tsc && pnpm lint && pnpm fmt:check && pnpm test`
Expected: すべて成功（挙動不変のリファクタ）

- [ ] **Step 6: コミット（構造変更として明示）**

```bash
git add src/client/ThreadBlock.tsx src/client/GitHubDiff.tsx src/client/DiffFileCard.tsx src/client/ConversationSection.tsx
git commit -m "refactor: make ThreadBlock onReply return a Promise (callers use mutateAsync) (structural)"
```

---

## Task 5: ThreadBlock を配線（返信下書き + 成功時クリア）

**Files:**
- Modify: `src/client/ThreadBlock.tsx`

- [ ] **Step 1: import を追加し、useState を置換**

`src/client/ThreadBlock.tsx` の import に追加:

```tsx
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
```

`import { useState, useRef, useLayoutEffect } from "react";` から `useState` を削除:

```tsx
import { useRef, useLayoutEffect } from "react";
```

コンポーネント本体先頭の

```tsx
  const [text, setText] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useT();
```

を次に置換（root id が無いスレッドは永続化しない＝ null キー）:

```tsx
  const rootId = thread.comments[0]?.commentId;
  const { text, setText, clear } = useDraft(rootId ? draftKey.reply(rootId) : null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useT();
```

- [ ] **Step 2: submit を「成功時のみクリア」に変更**

Task 4 で入れた onSubmit:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            void onReply(v).catch(() => {});
            setText("");
          }
        }}
```

を次に変更（成功時のみ clear。失敗時は下書きを残す）:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            void onReply(v)
              .then(() => clear())
              .catch(() => {});
          }
        }}
```

- [ ] **Step 3: 送信中は textarea も disabled**

textarea:

```tsx
        <textarea
          ref={taRef}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("comment.reply")}
        />
```

を次に変更:

```tsx
        <textarea
          ref={taRef}
          rows={2}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("comment.reply")}
        />
```

- [ ] **Step 4: 型チェック / lint / fmt / テスト**

Run: `pnpm exec tsc && pnpm lint && pnpm fmt:check && pnpm test`
Expected: すべて成功

- [ ] **Step 5: コミット**

```bash
git add src/client/ThreadBlock.tsx
git commit -m "feat: persist reply drafts across reloads (clear only on success)"
```

---

## Task 6: ConversationSection の general 欄を配線

**Files:**
- Modify: `src/client/ConversationSection.tsx`

- [ ] **Step 1: import を追加し、useState を置換**

`src/client/ConversationSection.tsx` の import に追加:

```tsx
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
```

さらに `import { useState } from "react";` の行を**削除**する（置換後 general 欄以外で未使用になり、`oxlint --deny-warnings` が失敗するため）。

コンポーネント内の

```tsx
  const [text, setText] = useState("");
  const { t } = useT();
```

を次に置換:

```tsx
  const { text, setText, clear } = useDraft(draftKey.conversation(repo, prId));
  const { t } = useT();
```

- [ ] **Step 2: submit を「成功時のみクリア」に変更**

general 欄のフォーム onSubmit:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            general.mutate(v);
            setText("");
          }
        }}
```

を次に変更（`general` の mutation-level onSuccess=invalidate はそのまま動き、加えて per-call onSuccess で clear）:

```tsx
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) general.mutate(v, { onSuccess: () => clear() });
        }}
```

- [ ] **Step 3: 送信中は textarea も disabled**

general 欄の textarea:

```tsx
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("conversation.placeholder")}
        />
```

を次に変更:

```tsx
        <textarea
          rows={3}
          value={text}
          disabled={general.isPending}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("conversation.placeholder")}
        />
```

- [ ] **Step 4: 型チェック / lint / fmt / テスト**

Run: `pnpm exec tsc && pnpm lint && pnpm fmt:check && pnpm test`
Expected: すべて成功

- [ ] **Step 5: コミット**

```bash
git add src/client/ConversationSection.tsx
git commit -m "feat: persist PR-wide comment drafts across reloads (clear on success)"
```

---

## Task 7: 実アプリでの動作確認（手動 E2E）

**Files:** なし（検証のみ）

前提: 検証環境は `local-review-ui-test` リポジトリの PR #1、`personal` プロファイル、dev サーバは port 3001（3000 は Redmine が使用）。

- [ ] **Step 1: dev サーバ起動**

Run: `PORT=3001 AWS_PROFILE=personal pnpm dev`（別ターミナル。既に起動済みなら不要）

- [ ] **Step 2: 各下書きがリロードで残ることを確認**

1. PR #1 を開く。
2. インライン: 差分の行をクリック → コメント欄に文章を途中まで入力 → **送信せずリロード** → 同じ行を再度開くと下書きが残っている。
3. 返信: 既存スレッドの返信欄に途中まで入力 → **リロード** → 返信欄に下書きが残っている。
4. PR全体: 会話欄に途中まで入力 → **リロード** → 会話欄に下書きが残っている。

- [ ] **Step 3: 送信で消えることを確認**

各欄で実際に送信 → 送信済みコメントが表示され、入力欄が空に戻る → リロードしても下書きは復活しない（送信済みコメントのみ表示）。

- [ ] **Step 4: 送信失敗時に下書きが残ることを確認（任意）**

（AWS 資格情報を失効させる等で）送信を失敗させ、エラー表示後も入力中の下書きが消えないことを確認。難しければ Step 2–3 の確認で可とする。

---

## Self-Review 結果（記録）

- **Spec 網羅**: モジュール構成(Task 1,2) / キー方式・commit id 込み inline(Task 1) / インライン配線(Task 3) / 返信配線(Task 4,5) / PR全体配線(Task 6) / 成功時クリア(Task 3,5,6) / storage 例外安全(Task 1) / textarea disabled(Task 3,5,6) / テスト観点(Task 1) / 手動確認(Task 7)。すべて対応タスクあり。
- **型整合**: `useDraft(key: string | null)` を Task 2 で定義し Task 3/5/6 で使用。`draftKey.inline/reply/conversation` の引数順は Task 1 定義と各配線で一致。`onReply: (content: string) => Promise<unknown>` を Task 4 で定義し 4 呼び出し側すべて `mutateAsync(...)`/`Promise.resolve()` を返す。
- **プレースホルダ**: なし（全ステップに実コード・実コマンド）。
