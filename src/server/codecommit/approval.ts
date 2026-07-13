import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetPullRequestApprovalStatesCommand,
  UpdatePullRequestApprovalStateCommand,
} from "@aws-sdk/client-codecommit";
import type { ApprovalInfo, ApprovalStateValue } from "../../shared/types";

export async function getApprovalState(
  client: CodeCommitClient,
  pullRequestId: string,
): Promise<ApprovalInfo> {
  const pr = await client.send(new GetPullRequestCommand({ pullRequestId }));
  const revisionId = pr.pullRequest?.revisionId ?? "";
  const res = await client.send(
    new GetPullRequestApprovalStatesCommand({ pullRequestId, revisionId }),
  );
  return {
    revisionId,
    approvals: (res.approvals ?? []).map((a) => ({
      userArn: a.userArn ?? "",
      approvalState: a.approvalState ?? "",
    })),
  };
}

export async function setApprovalState(
  client: CodeCommitClient,
  pullRequestId: string,
  approvalState: ApprovalStateValue,
): Promise<void> {
  // 承認直前に最新 revisionId を取得（古いと RevisionNotCurrentException）。
  const pr = await client.send(new GetPullRequestCommand({ pullRequestId }));
  const revisionId = pr.pullRequest?.revisionId ?? "";
  await client.send(
    new UpdatePullRequestApprovalStateCommand({ pullRequestId, revisionId, approvalState }),
  );
}
