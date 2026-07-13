import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetPullRequestApprovalStatesCommand,
  UpdatePullRequestApprovalStateCommand,
} from "@aws-sdk/client-codecommit";
import { getApprovalState, setApprovalState } from "./approval";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getApprovalState", () => {
  it("revisionId と approvals を返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { revisionId: "rev1" } });
    ccMock.on(GetPullRequestApprovalStatesCommand).resolves({
      approvals: [{ userArn: "arn:u", approvalState: "APPROVE" }],
    });
    const info = await getApprovalState(new CodeCommitClient({}), "1");
    expect(info).toEqual({
      revisionId: "rev1",
      approvals: [{ userArn: "arn:u", approvalState: "APPROVE" }],
    });
  });
});

describe("setApprovalState", () => {
  it("最新 revisionId を取得してから更新する", async () => {
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { revisionId: "rev2" } });
    ccMock.on(UpdatePullRequestApprovalStateCommand).resolves({});
    await setApprovalState(new CodeCommitClient({}), "1", "APPROVE");
    const calls = ccMock.commandCalls(UpdatePullRequestApprovalStateCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input).toMatchObject({
      pullRequestId: "1",
      revisionId: "rev2",
      approvalState: "APPROVE",
    });
  });
});
