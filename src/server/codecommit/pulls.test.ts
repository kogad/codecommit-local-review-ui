import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  ListPullRequestsCommand,
  GetPullRequestCommand,
} from "@aws-sdk/client-codecommit";
import { listOpenPullRequests, getPullRequest } from "./pulls";

const ccMock = mockClient(CodeCommitClient);

beforeEach(() => ccMock.reset());

describe("listOpenPullRequests", () => {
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

    const result = await listOpenPullRequests(new CodeCommitClient({}), "repo-a");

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

    const result = await listOpenPullRequests(new CodeCommitClient({}), "repo-a");

    expect(result).toHaveLength(2);
  });
});

describe("getPullRequest", () => {
  it("単一 PR を PullRequestSummary で返す", async () => {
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

    const result = await getPullRequest(new CodeCommitClient({}), "1");

    expect(result).toEqual({
      pullRequestId: "1",
      title: "Fix bug",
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
