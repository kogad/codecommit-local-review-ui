import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  CreatePullRequestCommand,
  ListPullRequestsCommand,
  GetPullRequestCommand,
} from "@aws-sdk/client-codecommit";
import { createPullRequest, listPullRequests, getPullRequest } from "./pulls";

const ccMock = mockClient(CodeCommitClient);

beforeEach(() => ccMock.reset());

describe("listPullRequests", () => {
  it("OPEN な PR を詳細付きで返す", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: ["1"] });
    ccMock.on(GetPullRequestCommand, { pullRequestId: "1" }).resolves({
      pullRequest: {
        pullRequestId: "1",
        title: "Fix bug",
        authorArn: "arn:aws:iam::111:user/alice",
        pullRequestStatus: "OPEN",
        pullRequestTargets: [
          { sourceReference: "refs/heads/feature", destinationReference: "refs/heads/main" },
        ],
      },
    });

    const result = await listPullRequests(new CodeCommitClient({}), "repo-a");

    expect(result).toEqual([
      {
        pullRequestId: "1",
        title: "Fix bug",
        authorArn: "arn:aws:iam::111:user/alice",
        pullRequestStatus: "OPEN",
        sourceReference: "refs/heads/feature",
        destinationReference: "refs/heads/main",
        creationDate: undefined,
        isMerged: false,
      },
    ]);
  });

  it("ListPullRequests の nextToken を辿って全件取得する", async () => {
    ccMock
      .on(ListPullRequestsCommand)
      .resolvesOnce({ pullRequestIds: ["1"], nextToken: "t1" })
      .resolvesOnce({ pullRequestIds: ["2"] });
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { pullRequestId: "x", title: "t" } });

    const result = await listPullRequests(new CodeCommitClient({}), "repo-a");

    expect(result).toHaveLength(2);
  });

  it("status を渡すと ListPullRequests の pullRequestStatus に反映する", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: [] });
    await listPullRequests(new CodeCommitClient({}), "repo-a", "CLOSED");
    const input = ccMock.commandCalls(ListPullRequestsCommand)[0].args[0].input;
    expect(input.pullRequestStatus).toBe("CLOSED");
  });

  it("status 未指定なら pullRequestStatus を送らない（全件）", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: [] });
    await listPullRequests(new CodeCommitClient({}), "repo-a");
    const input = ccMock.commandCalls(ListPullRequestsCommand)[0].args[0].input;
    expect(input.pullRequestStatus).toBeUndefined();
  });

  it("複数 PR を ID 順どおりに詳細付きで返す", async () => {
    const ids = Array.from({ length: 25 }, (_, i) => String(i + 1));
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: ids });
    for (const id of ids) {
      ccMock.on(GetPullRequestCommand, { pullRequestId: id }).resolves({
        pullRequest: { pullRequestId: id, title: `PR ${id}` },
      });
    }
    const result = await listPullRequests(new CodeCommitClient({}), "repo-a");
    expect(result.map((p) => p.pullRequestId)).toEqual(ids);
  });
});

describe("getPullRequest", () => {
  it("単一 PR を PullRequestSummary で返す", async () => {
    ccMock.on(GetPullRequestCommand, { pullRequestId: "1" }).resolves({
      pullRequest: {
        pullRequestId: "1",
        title: "Fix bug",
        description: "PR body text",
        authorArn: "arn:aws:iam::111:user/alice",
        pullRequestStatus: "OPEN",
        pullRequestTargets: [
          { sourceReference: "refs/heads/feature", destinationReference: "refs/heads/main" },
        ],
      },
    });

    const result = await getPullRequest(new CodeCommitClient({}), "1");

    expect(result).toEqual({
      pullRequestId: "1",
      title: "Fix bug",
      description: "PR body text",
      authorArn: "arn:aws:iam::111:user/alice",
      pullRequestStatus: "OPEN",
      sourceReference: "refs/heads/feature",
      destinationReference: "refs/heads/main",
      creationDate: undefined,
      isMerged: false,
    });
  });

  it("mergeMetadata.isMerged を PullRequestSummary に反映する", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: {
        pullRequestId: "9",
        title: "merged pr",
        pullRequestStatus: "CLOSED",
        pullRequestTargets: [{ mergeMetadata: { isMerged: true } }],
      },
    });
    const summary = await getPullRequest(new CodeCommitClient({}), "9");
    expect(summary.isMerged).toBe(true);
  });
});

describe("createPullRequest", () => {
  it("同一リポジトリ内の2ブランチから PR を作成する", async () => {
    ccMock.on(CreatePullRequestCommand).resolves({
      pullRequest: {
        pullRequestId: "42",
        title: "Add search",
        pullRequestStatus: "OPEN",
        pullRequestTargets: [{ sourceReference: "feature", destinationReference: "main" }],
      },
    });

    const result = await createPullRequest(new CodeCommitClient({}), {
      repositoryName: "repo-a",
      title: "Add search",
      description: "Details",
      sourceReference: "feature",
      destinationReference: "main",
    });

    expect(result.pullRequestId).toBe("42");
    expect(ccMock.commandCalls(CreatePullRequestCommand)[0].args[0].input).toMatchObject({
      title: "Add search",
      targets: [
        {
          repositoryName: "repo-a",
          sourceReference: "feature",
          destinationReference: "main",
        },
      ],
    });
  });
});
