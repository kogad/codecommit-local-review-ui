// 承認操作で起こりうる想定エラーを HTTP status + エラー code に翻訳する。
// 表示文言はクライアント側で code から解決する（i18n）。該当しなければ null（再スロー）。
export function describeApprovalError(err: unknown): { status: 409; code: string } | null {
  if (err === null || typeof err !== "object") return null;
  const name = (err as { name?: unknown }).name;
  if (name === "PullRequestCannotBeApprovedByAuthorException") {
    return { status: 409, code: "SELF_APPROVAL" };
  }
  if (name === "RevisionNotCurrentException") {
    return { status: 409, code: "STALE_REVISION" };
  }
  return null;
}
