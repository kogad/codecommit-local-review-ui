// マージ操作で起こりうる想定エラーを HTTP status + エラー code に翻訳する。
// 表示文言はクライアント側で code から解決する（i18n）。該当しなければ null（再スロー）。
export function describeMergeError(err: unknown): { status: 400 | 409; code: string } | null {
  if (err === null || typeof err !== "object") return null;
  const name = (err as { name?: unknown }).name;
  switch (name) {
    case "PullRequestApprovalRulesNotSatisfiedException":
      return { status: 409, code: "MERGE_UNAPPROVED" };
    case "TipOfSourceReferenceIsDifferentException":
    case "ConcurrentReferenceUpdateException":
      // どちらも「参照が動いた」＝競合ではない。再読み込みして再試行で回復しうる。
      return { status: 409, code: "STALE_SOURCE" };
    case "PullRequestAlreadyClosedException":
      return { status: 409, code: "PR_CLOSED" };
    case "ManualMergeRequiredException":
      return { status: 409, code: "MERGE_CONFLICT" };
    case "CommitMessageLengthExceededException":
      // 想定内の入力エラー。未マッピングだと INTERNAL(500) に落ちる。
      return { status: 400, code: "VALIDATION" };
    default:
      return null;
  }
}
