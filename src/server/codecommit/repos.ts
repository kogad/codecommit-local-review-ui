import {
  CodeCommitClient,
  ListRepositoriesCommand,
  GetRepositoryCommand,
} from "@aws-sdk/client-codecommit";
import type { RepoSummary } from "../../shared/types";
import { paginate } from "./pagination";

// N+1（リポジトリ数ぶん GetRepository を呼ぶ）だが MVP の規模では許容。
export async function listRepositories(client: CodeCommitClient): Promise<RepoSummary[]> {
  const repos = await paginate<{ repositoryName?: string }, string>(async (token) => {
    const res = await client.send(new ListRepositoriesCommand({ nextToken: token }));
    return { items: res.repositories ?? [], nextToken: res.nextToken };
  });

  return Promise.all(
    repos
      .filter((r): r is { repositoryName: string } => Boolean(r.repositoryName))
      .map(async (r) => {
        const res = await client.send(
          new GetRepositoryCommand({ repositoryName: r.repositoryName }),
        );
        const meta = res.repositoryMetadata;
        return {
          repositoryName: r.repositoryName,
          repositoryId: meta?.repositoryId,
          description: meta?.repositoryDescription,
          defaultBranch: meta?.defaultBranch,
        };
      }),
  );
}
