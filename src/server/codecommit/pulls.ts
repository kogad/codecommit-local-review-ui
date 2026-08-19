import {
  CodeCommitClient,
  CreatePullRequestCommand,
  ListPullRequestsCommand,
  GetPullRequestCommand,
  type PullRequest,
} from "@aws-sdk/client-codecommit";
import type { PullRequestSummary } from "../../shared/types";
import { paginate } from "./pagination";

// GetPullRequest を無制限に並行発火するとスロットリングし得るため、並行数を制限する。
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = Array.from<R>({ length: items.length });
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function toSummary(pr: PullRequest | undefined, fallbackId: string): PullRequestSummary {
  const target = pr?.pullRequestTargets?.[0];
  return {
    pullRequestId: pr?.pullRequestId ?? fallbackId,
    title: pr?.title ?? "",
    description: pr?.description,
    authorArn: pr?.authorArn,
    pullRequestStatus: pr?.pullRequestStatus,
    sourceReference: target?.sourceReference,
    destinationReference: target?.destinationReference,
    creationDate: pr?.creationDate ? pr.creationDate.toISOString() : undefined,
    isMerged: target?.mergeMetadata?.isMerged ?? false,
  };
}

export async function getPullRequest(
  client: CodeCommitClient,
  pullRequestId: string,
): Promise<PullRequestSummary> {
  const res = await client.send(new GetPullRequestCommand({ pullRequestId }));
  return toSummary(res.pullRequest, pullRequestId);
}

export async function listPullRequests(
  client: CodeCommitClient,
  repositoryName: string,
  status?: "OPEN" | "CLOSED",
): Promise<PullRequestSummary[]> {
  const ids = await paginate<string, string>(async (token) => {
    const res = await client.send(
      new ListPullRequestsCommand({
        repositoryName,
        pullRequestStatus: status,
        nextToken: token,
      }),
    );
    return { items: res.pullRequestIds ?? [], nextToken: res.nextToken };
  });

  return mapWithConcurrency(ids, 10, (id) => getPullRequest(client, id));
}

export async function createPullRequest(
  client: CodeCommitClient,
  input: {
    repositoryName: string;
    title: string;
    description?: string;
    sourceReference: string;
    destinationReference: string;
  },
): Promise<PullRequestSummary> {
  const result = await client.send(
    new CreatePullRequestCommand({
      title: input.title,
      description: input.description,
      targets: [
        {
          repositoryName: input.repositoryName,
          sourceReference: input.sourceReference,
          destinationReference: input.destinationReference,
        },
      ],
    }),
  );
  return toSummary(result.pullRequest, result.pullRequest?.pullRequestId ?? "");
}
