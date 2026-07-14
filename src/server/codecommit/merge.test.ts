import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import { CodeCommitClient, GetMergeOptionsCommand } from "@aws-sdk/client-codecommit";
import { getMergeOptions } from "./merge";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getMergeOptions", () => {
  it("CodeCommit enum を MergeStrategy に変換して返す", async () => {
    ccMock.on(GetMergeOptionsCommand).resolves({
      mergeOptions: ["FAST_FORWARD_MERGE", "SQUASH_MERGE", "THREE_WAY_MERGE"],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
    });
    const info = await getMergeOptions(new CodeCommitClient({}), "repo-a", "feature", "main");
    expect(info).toEqual({
      strategies: ["FAST_FORWARD", "SQUASH", "THREE_WAY"],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
    });
    const call = ccMock.commandCalls(GetMergeOptionsCommand)[0];
    expect(call.args[0].input).toMatchObject({
      repositoryName: "repo-a",
      sourceCommitSpecifier: "feature",
      destinationCommitSpecifier: "main",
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
