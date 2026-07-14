import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetCommitCommand,
} from "@aws-sdk/client-codecommit";
import { listPrCommits } from "./commits";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("listPrCommits", () => {
  it("sourceCommit から mergeBase 手前まで親を辿って新しい順に返す", async () => {
    ccMock.on(GetPullRequestCommand, { pullRequestId: "1" }).resolves({
      pullRequest: {
        pullRequestTargets: [{ sourceCommit: "c3", mergeBase: "base" }],
      },
    });
    ccMock.on(GetCommitCommand, { commitId: "c3" }).resolves({
      commit: {
        parents: ["c2"],
        message: "third\n\nbody",
        author: { name: "alice", date: "1700000300 +0900" },
      },
    });
    ccMock.on(GetCommitCommand, { commitId: "c2" }).resolves({
      commit: { parents: ["base"], message: "second", author: { name: "bob" } },
    });

    const commits = await listPrCommits(new CodeCommitClient({}), "repo-a", "1");

    expect(commits).toEqual([
      {
        commitId: "c3",
        message: "third\n\nbody",
        authorName: "alice",
        date: new Date(1700000300 * 1000).toISOString(),
        parentId: "c2",
      },
      {
        commitId: "c2",
        message: "second",
        authorName: "bob",
        date: undefined,
        parentId: "base",
      },
    ]);
  });

  it("mergeBase が無い場合は destinationCommit を境界に使う", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: {
        pullRequestTargets: [{ sourceCommit: "c1", destinationCommit: "dest" }],
      },
    });
    ccMock.on(GetCommitCommand, { commitId: "c1" }).resolves({
      commit: { parents: ["dest"], message: "only" },
    });

    const commits = await listPrCommits(new CodeCommitClient({}), "repo-a", "1");

    expect(commits.map((c) => c.commitId)).toEqual(["c1"]);
  });
});
