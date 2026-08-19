import {
  CodeCommitClient,
  GetFolderCommand,
  GetRepositoryCommand,
  ListBranchesCommand,
  ListRepositoriesCommand,
} from "@aws-sdk/client-codecommit";
import type {
  RepositoryDetails,
  RepositoryTree,
  RepositoryTreeEntry,
  RepoSummary,
} from "../../shared/types";
import { paginate } from "./pagination";

export async function listRepositories(client: CodeCommitClient): Promise<RepoSummary[]> {
  const repos = await paginate<{ repositoryName?: string; repositoryId?: string }, string>(
    async (token) => {
      const res = await client.send(new ListRepositoriesCommand({ nextToken: token }));
      return { items: res.repositories ?? [], nextToken: res.nextToken };
    },
  );

  return repos
    .filter((r): r is { repositoryName: string; repositoryId?: string } =>
      Boolean(r.repositoryName),
    )
    .map((r) => ({ repositoryName: r.repositoryName, repositoryId: r.repositoryId }));
}

export async function getRepositoryDetails(
  client: CodeCommitClient,
  repositoryName: string,
): Promise<RepositoryDetails> {
  const { repositoryMetadata: repo } = await client.send(
    new GetRepositoryCommand({ repositoryName }),
  );
  return {
    repositoryName: repo?.repositoryName ?? repositoryName,
    repositoryId: repo?.repositoryId,
    description: repo?.repositoryDescription,
    defaultBranch: repo?.defaultBranch,
    lastModifiedDate: repo?.lastModifiedDate?.toISOString(),
    cloneUrlHttp: repo?.cloneUrlHttp,
    cloneUrlSsh: repo?.cloneUrlSsh,
  };
}

export function listBranches(client: CodeCommitClient, repositoryName: string): Promise<string[]> {
  return paginate<string, string>(async (token) => {
    const result = await client.send(new ListBranchesCommand({ repositoryName, nextToken: token }));
    return { items: result.branches ?? [], nextToken: result.nextToken };
  });
}

export async function getRepositoryTree(
  client: CodeCommitClient,
  repositoryName: string,
  commitSpecifier: string,
  folderPath: string,
): Promise<RepositoryTree> {
  const result = await client.send(
    new GetFolderCommand({ repositoryName, commitSpecifier, folderPath }),
  );
  const entries: RepositoryTreeEntry[] = [
    ...(result.subFolders ?? []).map((entry) => ({
      name: entry.relativePath ?? entry.absolutePath ?? "",
      path: entry.absolutePath ?? "",
      kind: "folder" as const,
      objectId: entry.treeId,
    })),
    ...(result.files ?? []).map((entry) => ({
      name: entry.relativePath ?? entry.absolutePath ?? "",
      path: entry.absolutePath ?? "",
      kind: "file" as const,
      objectId: entry.blobId,
    })),
    ...(result.symbolicLinks ?? []).map((entry) => ({
      name: entry.relativePath ?? entry.absolutePath ?? "",
      path: entry.absolutePath ?? "",
      kind: "symlink" as const,
      objectId: entry.blobId,
    })),
    ...(result.subModules ?? []).map((entry) => ({
      name: entry.relativePath ?? entry.absolutePath ?? "",
      path: entry.absolutePath ?? "",
      kind: "submodule" as const,
      objectId: entry.commitId,
    })),
  ].filter((entry) => entry.name && entry.path);

  return {
    path: result.folderPath ?? folderPath,
    commitId: result.commitId ?? commitSpecifier,
    entries,
  };
}
