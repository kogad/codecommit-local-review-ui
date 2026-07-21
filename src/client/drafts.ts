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
  // 範囲コメントの下書き。終端行が同じ単一行コメントと衝突しないよう start+end を含める。
  inlineRange(
    repo: string,
    prId: string,
    beforeCommit: string,
    afterCommit: string,
    filePath: string,
    relativeFileVersion: string,
    startLine: number,
    endLine: number,
  ): string {
    return buildKey([
      "inline-range",
      repo,
      prId,
      beforeCommit,
      afterCommit,
      filePath,
      relativeFileVersion,
      String(startLine),
      String(endLine),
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
