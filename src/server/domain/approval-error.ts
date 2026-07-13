// 承認操作で起こりうる想定エラーを 409 + 日本語メッセージに翻訳する。
// 該当しなければ null（呼び出し側で再スロー → onError の 500/401 へ）。
export function describeApprovalError(err: unknown): { status: 409; message: string } | null {
  if (err === null || typeof err !== "object") return null;
  const name = (err as { name?: unknown }).name;
  if (name === "PullRequestCannotBeApprovedByAuthorException") {
    return { status: 409, message: "自分が作成した PR は承認できません。" };
  }
  if (name === "RevisionNotCurrentException") {
    return {
      status: 409,
      message: "PR が更新されています。再読み込みしてから操作してください。",
    };
  }
  return null;
}
