import {
  CodeCommitClient,
  GetMergeOptionsCommand,
  MergePullRequestByFastForwardCommand,
  MergePullRequestBySquashCommand,
  MergePullRequestByThreeWayCommand,
} from "@aws-sdk/client-codecommit";
import type { MergeStrategy, MergeOptionsInfo, MergeResult } from "../../shared/types";

// CodeCommit の MergeOptionTypeEnum → 自前の MergeStrategy。
const ENUM_TO_STRATEGY: Record<string, MergeStrategy> = {
  FAST_FORWARD_MERGE: "FAST_FORWARD",
  SQUASH_MERGE: "SQUASH",
  THREE_WAY_MERGE: "THREE_WAY",
};

export async function getMergeOptions(
  client: CodeCommitClient,
  repositoryName: string,
  sourceSpecifier: string,
  destinationSpecifier: string,
): Promise<MergeOptionsInfo> {
  const res = await client.send(
    new GetMergeOptionsCommand({
      repositoryName,
      sourceCommitSpecifier: sourceSpecifier,
      destinationCommitSpecifier: destinationSpecifier,
      conflictDetailLevel: "LINE_LEVEL",
    }),
  );
  const strategies = (res.mergeOptions ?? [])
    .map((o) => ENUM_TO_STRATEGY[o])
    .filter((s): s is MergeStrategy => s !== undefined);
  return {
    strategies,
    sourceCommitId: res.sourceCommitId ?? "",
    destinationCommitId: res.destinationCommitId ?? "",
    ...(res.baseCommitId ? { baseCommitId: res.baseCommitId } : {}),
  };
}

export async function mergePullRequest(
  client: CodeCommitClient,
  params: {
    repositoryName: string;
    pullRequestId: string;
    strategy: MergeStrategy;
    sourceCommitId: string;
    commitMessage?: string;
  },
): Promise<MergeResult> {
  const { repositoryName, pullRequestId, strategy, sourceCommitId, commitMessage } = params;
  const base = { repositoryName, pullRequestId, sourceCommitId };

  let pr;
  if (strategy === "FAST_FORWARD") {
    // FF は commitMessage を持たない。
    const res = await client.send(new MergePullRequestByFastForwardCommand(base));
    pr = res.pullRequest;
  } else if (strategy === "SQUASH") {
    const res = await client.send(
      new MergePullRequestBySquashCommand({
        ...base,
        commitMessage,
        conflictDetailLevel: "LINE_LEVEL",
      }),
    );
    pr = res.pullRequest;
  } else {
    const res = await client.send(
      new MergePullRequestByThreeWayCommand({
        ...base,
        commitMessage,
        conflictDetailLevel: "LINE_LEVEL",
      }),
    );
    pr = res.pullRequest;
  }

  return {
    isMerged: pr?.pullRequestTargets?.[0]?.mergeMetadata?.isMerged ?? false,
    pullRequestStatus: pr?.pullRequestStatus ?? "",
  };
}
