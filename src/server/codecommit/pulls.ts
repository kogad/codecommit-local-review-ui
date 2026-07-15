import {
  CodeCommitClient,
  ListPullRequestsCommand,
  GetPullRequestCommand,
  type PullRequest,
} from "@aws-sdk/client-codecommit";
import type { PullRequestSummary } from "../../shared/types";
import { paginate } from "./pagination";

function toSummary(pr: PullRequest | undefined, fallbackId: string): PullRequestSummary {
  const target = pr?.pullRequestTargets?.[0];
  return {
    pullRequestId: pr?.pullRequestId ?? fallbackId,
    title: pr?.title ?? "",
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

  return Promise.all(ids.map((id) => getPullRequest(client, id)));
}
