import { CodeCommitClient, GetMergeOptionsCommand } from "@aws-sdk/client-codecommit";
import type { MergeStrategy, MergeOptionsInfo } from "../../shared/types";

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
    }),
  );
  const strategies = (res.mergeOptions ?? [])
    .map((o) => ENUM_TO_STRATEGY[o])
    .filter((s): s is MergeStrategy => s !== undefined);
  return {
    strategies,
    sourceCommitId: res.sourceCommitId ?? "",
    destinationCommitId: res.destinationCommitId ?? "",
  };
}
