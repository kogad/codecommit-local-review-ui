import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetMergeOptionsCommand,
  MergePullRequestByFastForwardCommand,
  MergePullRequestBySquashCommand,
  MergePullRequestByThreeWayCommand,
} from "@aws-sdk/client-codecommit";
import { getMergeOptions, mergePullRequest } from "./merge";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getMergeOptions", () => {
  it("CodeCommit enum を MergeStrategy に変換して返す", async () => {
    ccMock.on(GetMergeOptionsCommand).resolves({
      mergeOptions: ["FAST_FORWARD_MERGE", "SQUASH_MERGE", "THREE_WAY_MERGE"],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
      baseCommitId: "base1",
    });
    const info = await getMergeOptions(new CodeCommitClient({}), "repo-a", "feature", "main");
    expect(info).toEqual({
      strategies: ["FAST_FORWARD", "SQUASH", "THREE_WAY"],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
      baseCommitId: "base1",
    });
    const call = ccMock.commandCalls(GetMergeOptionsCommand)[0];
    expect(call.args[0].input).toMatchObject({
      repositoryName: "repo-a",
      sourceCommitSpecifier: "feature",
      destinationCommitSpecifier: "main",
      conflictDetailLevel: "LINE_LEVEL",
    });
  });

  it("競合で mergeOptions が空なら strategies も空", async () => {
    ccMock.on(GetMergeOptionsCommand).resolves({
      mergeOptions: [],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
    });
    const info = await getMergeOptions(new CodeCommitClient({}), "repo-a", "feature", "main");
    expect(info.strategies).toEqual([]);
  });
});

describe("mergePullRequest", () => {
  it("FAST_FORWARD は FastForward コマンドを送り、commitMessage を含めない", async () => {
    ccMock.on(MergePullRequestByFastForwardCommand).resolves({
      pullRequest: {
        pullRequestStatus: "CLOSED",
        pullRequestTargets: [{ mergeMetadata: { isMerged: true } }],
      },
    });
    const result = await mergePullRequest(new CodeCommitClient({}), {
      repositoryName: "repo-a",
      pullRequestId: "1",
      strategy: "FAST_FORWARD",
      sourceCommitId: "src1",
      commitMessage: "should be ignored",
    });
    expect(result).toEqual({ isMerged: true, pullRequestStatus: "CLOSED" });
    const call = ccMock.commandCalls(MergePullRequestByFastForwardCommand)[0];
    expect(call.args[0].input).toEqual({
      repositoryName: "repo-a",
      pullRequestId: "1",
      sourceCommitId: "src1",
    });
    expect(call.args[0].input).not.toHaveProperty("commitMessage");
  });

  it("SQUASH は Squash コマンドを送り、commitMessage を含める", async () => {
    ccMock.on(MergePullRequestBySquashCommand).resolves({
      pullRequest: {
        pullRequestStatus: "CLOSED",
        pullRequestTargets: [{ mergeMetadata: { isMerged: true } }],
      },
    });
    await mergePullRequest(new CodeCommitClient({}), {
      repositoryName: "repo-a",
      pullRequestId: "1",
      strategy: "SQUASH",
      sourceCommitId: "src1",
      commitMessage: "squash msg",
    });
    const call = ccMock.commandCalls(MergePullRequestBySquashCommand)[0];
    expect(call.args[0].input).toMatchObject({
      repositoryName: "repo-a",
      pullRequestId: "1",
      sourceCommitId: "src1",
      commitMessage: "squash msg",
      conflictDetailLevel: "LINE_LEVEL",
    });
  });

  it("THREE_WAY は ThreeWay コマンドを送る", async () => {
    ccMock.on(MergePullRequestByThreeWayCommand).resolves({
      pullRequest: {
        pullRequestStatus: "CLOSED",
        pullRequestTargets: [{ mergeMetadata: { isMerged: true } }],
      },
    });
    await mergePullRequest(new CodeCommitClient({}), {
      repositoryName: "repo-a",
      pullRequestId: "1",
      strategy: "THREE_WAY",
      sourceCommitId: "src1",
      commitMessage: "3way msg",
    });
    expect(ccMock.commandCalls(MergePullRequestByThreeWayCommand)).toHaveLength(1);
    const call = ccMock.commandCalls(MergePullRequestByThreeWayCommand)[0];
    expect(call.args[0].input).toMatchObject({
      repositoryName: "repo-a",
      pullRequestId: "1",
      sourceCommitId: "src1",
      commitMessage: "3way msg",
      conflictDetailLevel: "LINE_LEVEL",
    });
  });
});
