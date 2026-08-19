import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetDifferencesCommand,
} from "@aws-sdk/client-codecommit";
import { getPullRequestDifferences, getDifferencesBetween } from "./differences";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getPullRequestDifferences", () => {
  it("mergeBase/source の差分とコメント用 destinationCommit を返す", async () => {
    ccMock.on(GetPullRequestCommand, { pullRequestId: "1" }).resolves({
      pullRequest: {
        pullRequestTargets: [
          { destinationCommit: "dest1", mergeBase: "base1", sourceCommit: "src1" },
        ],
      },
    });
    ccMock.on(GetDifferencesCommand).resolves({
      differences: [
        {
          beforeBlob: { blobId: "b1", path: "README.md" },
          afterBlob: { blobId: "a1", path: "README.md" },
          changeType: "M",
        },
      ],
    });

    const result = await getPullRequestDifferences(new CodeCommitClient({}), "repo-a", "1");

    expect(result.beforeCommit).toBe("base1");
    expect(result.commentBeforeCommit).toBe("dest1");
    expect(result.afterCommit).toBe("src1");
    expect(result.files).toEqual([
      { path: "README.md", changeType: "M", beforeBlobId: "b1", afterBlobId: "a1" },
    ]);
    expect(ccMock.commandCalls(GetDifferencesCommand)[0].args[0].input).toMatchObject({
      beforeCommitSpecifier: "base1",
      afterCommitSpecifier: "src1",
    });
  });

  it("mergeBase が無い場合は destinationCommit を差分にも使う", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: {
        pullRequestTargets: [{ destinationCommit: "dest1", sourceCommit: "src1" }],
      },
    });
    ccMock.on(GetDifferencesCommand).resolves({ differences: [] });

    const result = await getPullRequestDifferences(new CodeCommitClient({}), "repo-a", "1");

    expect(result.beforeCommit).toBe("dest1");
    expect(result.commentBeforeCommit).toBe("dest1");
  });

  it("GetDifferences の大文字 NextToken を辿って全件取得する", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: { pullRequestTargets: [{ destinationCommit: "d", sourceCommit: "s" }] },
    });
    ccMock
      .on(GetDifferencesCommand)
      .resolvesOnce({
        differences: [{ afterBlob: { path: "a.ts" }, changeType: "A" }],
        NextToken: "t1",
      })
      .resolvesOnce({ differences: [{ afterBlob: { path: "b.ts" }, changeType: "A" }] });

    const result = await getPullRequestDifferences(new CodeCommitClient({}), "repo-a", "1");

    expect(result.files.map((f) => f.path)).toEqual(["a.ts", "b.ts"]);
  });
});

describe("getDifferencesBetween", () => {
  it("任意のコミット対で差分を返す（before 省略可）", async () => {
    ccMock.on(GetDifferencesCommand).resolves({
      differences: [{ afterBlob: { blobId: "a", path: "todo/main.go" }, changeType: "A" }],
    });

    const result = await getDifferencesBetween(new CodeCommitClient({}), "repo-a", "p1", "c1");

    expect(result).toEqual({
      beforeCommit: "p1",
      afterCommit: "c1",
      files: [{ path: "todo/main.go", changeType: "A", beforeBlobId: undefined, afterBlobId: "a" }],
    });
    const call = ccMock.commandCalls(GetDifferencesCommand)[0].args[0].input;
    expect(call).toMatchObject({
      repositoryName: "repo-a",
      beforeCommitSpecifier: "p1",
      afterCommitSpecifier: "c1",
    });
  });
});
