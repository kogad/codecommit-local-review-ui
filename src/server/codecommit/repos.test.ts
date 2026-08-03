import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import { CodeCommitClient, ListRepositoriesCommand } from "@aws-sdk/client-codecommit";
import { listRepositories } from "./repos";

const ccMock = mockClient(CodeCommitClient);

beforeEach(() => ccMock.reset());

describe("listRepositories", () => {
  it("ListRepositories の結果だけからリポジトリ一覧を返す（GetRepository は呼ばない）", async () => {
    ccMock.on(ListRepositoriesCommand).resolves({
      repositories: [{ repositoryName: "repo-a", repositoryId: "id-1" }],
    });

    const result = await listRepositories(new CodeCommitClient({}));

    expect(result).toEqual([{ repositoryName: "repo-a", repositoryId: "id-1" }]);
    expect(ccMock.calls()).toHaveLength(1);
  });

  it("ListRepositories の nextToken を辿って全件取得する", async () => {
    ccMock
      .on(ListRepositoriesCommand)
      .resolvesOnce({ repositories: [{ repositoryName: "repo-a" }], nextToken: "t1" })
      .resolvesOnce({ repositories: [{ repositoryName: "repo-b" }] });

    const result = await listRepositories(new CodeCommitClient({}));

    expect(result.map((r) => r.repositoryName)).toEqual(["repo-a", "repo-b"]);
  });
});
