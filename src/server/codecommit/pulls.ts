import {
  CodeCommitClient,
  ListPullRequestsCommand,
  GetPullRequestCommand,
} from "@aws-sdk/client-codecommit";
import type { PullRequestSummary } from "../../shared/types";
import { paginate } from "./pagination";

export async function listOpenPullRequests(
  client: CodeCommitClient,
  repositoryName: string,
): Promise<PullRequestSummary[]> {
  const ids = await paginate<string, string>(async (token) => {
    const res = await client.send(
      new ListPullRequestsCommand({
        repositoryName,
        pullRequestStatus: "OPEN",
        nextToken: token,
      }),
    );
    return { items: res.pullRequestIds ?? [], nextToken: res.nextToken };
  });

  return Promise.all(
    ids.map(async (id) => {
      const res = await client.send(new GetPullRequestCommand({ pullRequestId: id }));
      const pr = res.pullRequest;
      const target = pr?.pullRequestTargets?.[0];
      return {
        pullRequestId: pr?.pullRequestId ?? id,
        title: pr?.title ?? "",
        authorArn: pr?.authorArn,
        pullRequestStatus: pr?.pullRequestStatus,
        sourceReference: target?.sourceReference,
        destinationReference: target?.destinationReference,
        creationDate: pr?.creationDate ? pr.creationDate.toISOString() : undefined,
      };
    }),
  );
}
