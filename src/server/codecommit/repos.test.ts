import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetFolderCommand,
  GetRepositoryCommand,
  ListBranchesCommand,
  ListRepositoriesCommand,
} from "@aws-sdk/client-codecommit";
import { getRepositoryDetails, getRepositoryTree, listBranches, listRepositories } from "./repos";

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

describe("repository browsing", () => {
  it("リポジトリ詳細と ISO 形式の更新日時を返す", async () => {
    ccMock.on(GetRepositoryCommand).resolves({
      repositoryMetadata: {
        repositoryName: "repo-a",
        defaultBranch: "main",
        repositoryDescription: "hello",
        lastModifiedDate: new Date("2026-08-18T00:00:00.000Z"),
      },
    });

    await expect(getRepositoryDetails(new CodeCommitClient({}), "repo-a")).resolves.toMatchObject({
      repositoryName: "repo-a",
      defaultBranch: "main",
      description: "hello",
      lastModifiedDate: "2026-08-18T00:00:00.000Z",
    });
  });

  it("ブランチ一覧の全ページを返す", async () => {
    ccMock
      .on(ListBranchesCommand)
      .resolvesOnce({ branches: ["main"], nextToken: "next" })
      .resolvesOnce({ branches: ["feature"] });

    await expect(listBranches(new CodeCommitClient({}), "repo-a")).resolves.toEqual([
      "main",
      "feature",
    ]);
  });

  it("フォルダ内容を UI 用の共通エントリに変換する", async () => {
    ccMock.on(GetFolderCommand).resolves({
      commitId: "abc123",
      folderPath: "/src",
      subFolders: [{ relativePath: "components", absolutePath: "/src/components", treeId: "t1" }],
      files: [{ relativePath: "index.ts", absolutePath: "/src/index.ts", blobId: "b1" }],
    });

    await expect(
      getRepositoryTree(new CodeCommitClient({}), "repo-a", "main", "/src"),
    ).resolves.toEqual({
      path: "/src",
      commitId: "abc123",
      entries: [
        { name: "components", path: "/src/components", kind: "folder", objectId: "t1" },
        { name: "index.ts", path: "/src/index.ts", kind: "file", objectId: "b1" },
      ],
    });
  });
});
