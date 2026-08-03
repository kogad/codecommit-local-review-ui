import { CodeCommitClient, ListRepositoriesCommand } from "@aws-sdk/client-codecommit";
import type { RepoSummary } from "../../shared/types";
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
