import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  ListRepositoriesCommand,
  GetRepositoryCommand,
} from "@aws-sdk/client-codecommit";
import { listRepositories } from "./repos";

const ccMock = mockClient(CodeCommitClient);

beforeEach(() => ccMock.reset());

describe("listRepositories", () => {
  it("リポジトリ一覧をメタ情報付きで返す", async () => {
    ccMock.on(ListRepositoriesCommand).resolves({
      repositories: [{ repositoryName: "repo-a" }],
    });
    ccMock.on(GetRepositoryCommand, { repositoryName: "repo-a" }).resolves({
      repositoryMetadata: {
        repositoryId: "id-1",
        repositoryDescription: "A repo",
        defaultBranch: "main",
      },
    });

    const result = await listRepositories(new CodeCommitClient({}));

    expect(result).toEqual([
      {
        repositoryName: "repo-a",
        repositoryId: "id-1",
        description: "A repo",
        defaultBranch: "main",
      },
    ]);
  });

  it("ListRepositories の nextToken を辿って全件取得する", async () => {
    ccMock
      .on(ListRepositoriesCommand)
      .resolvesOnce({ repositories: [{ repositoryName: "repo-a" }], nextToken: "t1" })
      .resolvesOnce({ repositories: [{ repositoryName: "repo-b" }] });
    ccMock.on(GetRepositoryCommand).resolves({ repositoryMetadata: {} });

    const result = await listRepositories(new CodeCommitClient({}));

    expect(result.map((r) => r.repositoryName)).toEqual(["repo-a", "repo-b"]);
  });
});
