import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetDifferencesCommand,
} from "@aws-sdk/client-codecommit";
import type { PrDifferences } from "../../shared/types";
import { paginate } from "./pagination";
import { toChangedFiles } from "../domain/diff";

export async function getPullRequestDifferences(
  client: CodeCommitClient,
  repositoryName: string,
  pullRequestId: string,
): Promise<PrDifferences> {
  const pr = await client.send(new GetPullRequestCommand({ pullRequestId }));
  const target = pr.pullRequest?.pullRequestTargets?.[0];
  const beforeCommit = target?.destinationCommit ?? "";
  const afterCommit = target?.sourceCommit ?? "";

  // GetDifferences のページングは大文字 NextToken（他アクションと異なる）。
  const differences = await paginate<
    {
      beforeBlob?: { blobId?: string; path?: string };
      afterBlob?: { blobId?: string; path?: string };
      changeType?: string;
    },
    string
  >(async (token) => {
    const res = await client.send(
      new GetDifferencesCommand({
        repositoryName,
        beforeCommitSpecifier: beforeCommit,
        afterCommitSpecifier: afterCommit,
        NextToken: token,
      }),
    );
    return { items: res.differences ?? [], nextToken: res.NextToken };
  });

  return { beforeCommit, afterCommit, files: toChangedFiles(differences) };
}
