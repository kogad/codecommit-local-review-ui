import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetDifferencesCommand,
} from "@aws-sdk/client-codecommit";
import type { PrDifferences } from "../../shared/types";
import { paginate } from "./pagination";
import { toChangedFiles } from "../domain/diff";

// 任意のコミット対の差分（全件）。beforeCommit 省略時はルートコミット相当（全追加）。
export async function getDifferencesBetween(
  client: CodeCommitClient,
  repositoryName: string,
  beforeCommit: string | undefined,
  afterCommit: string,
): Promise<PrDifferences> {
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

  return { beforeCommit: beforeCommit ?? "", afterCommit, files: toChangedFiles(differences) };
}

export async function getPullRequestDifferences(
  client: CodeCommitClient,
  repositoryName: string,
  pullRequestId: string,
): Promise<PrDifferences> {
  const pr = await client.send(new GetPullRequestCommand({ pullRequestId }));
  const target = pr.pullRequest?.pullRequestTargets?.[0];
  const destinationCommit = target?.destinationCommit ?? "";
  const diff = await getDifferencesBetween(
    client,
    repositoryName,
    target?.mergeBase ?? destinationCommit,
    target?.sourceCommit ?? "",
  );
  return { ...diff, commentBeforeCommit: destinationCommit || diff.beforeCommit };
}
