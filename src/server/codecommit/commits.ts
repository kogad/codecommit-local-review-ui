import {
  CodeCommitClient,
  GetPullRequestCommand,
  GetCommitCommand,
} from "@aws-sdk/client-codecommit";
import type { PrCommit } from "../../shared/types";

// 暴走防止（異常に深い履歴でも API を叩き続けない）
const MAX_COMMITS = 100;

// CodeCommit の author.date は "epoch秒 タイムゾーン" 形式（例: "1700000300 +0900"）
function toIsoDate(raw: string | undefined): string | undefined {
  const epoch = raw?.split(" ")[0];
  if (!epoch || Number.isNaN(Number(epoch))) return undefined;
  return new Date(Number(epoch) * 1000).toISOString();
}

// PR のコミット一覧: sourceCommit から親を辿り、mergeBase（無ければ destinationCommit）
// の手前まで。新しい順。CodeCommit に「PR のコミット一覧」APIは無いため GetCommit で辿る。
export async function listPrCommits(
  client: CodeCommitClient,
  repositoryName: string,
  pullRequestId: string,
): Promise<PrCommit[]> {
  const pr = await client.send(new GetPullRequestCommand({ pullRequestId }));
  const target = pr.pullRequest?.pullRequestTargets?.[0];
  const boundary = target?.mergeBase ?? target?.destinationCommit;
  let current = target?.sourceCommit;

  const commits: PrCommit[] = [];
  while (current && current !== boundary && commits.length < MAX_COMMITS) {
    const res = await client.send(new GetCommitCommand({ repositoryName, commitId: current }));
    const commit = res.commit;
    const parentId = commit?.parents?.[0];
    commits.push({
      commitId: current,
      message: commit?.message ?? "",
      authorName: commit?.author?.name,
      date: toIsoDate(commit?.author?.date),
      parentId,
    });
    current = parentId;
  }
  return commits;
}
