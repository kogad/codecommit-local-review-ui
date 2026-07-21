import type { PrCommit } from "../shared/types";

export type CommitGroup = { label: string | undefined; commits: PrCommit[] };

// GitHub の Commits タブ風「Commits on <date>」見出し用に、隣接する同一日付の
// コミットを束ねる（入力順は保つ）。fmt はロケール整形済みラベルを返す。
export function groupCommitsByDate(
  commits: PrCommit[],
  fmt: (iso: string | undefined) => string | undefined,
): CommitGroup[] {
  const groups: CommitGroup[] = [];
  for (const c of commits) {
    const label = fmt(c.date);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.commits.push(c);
    } else {
      groups.push({ label, commits: [c] });
    }
  }
  return groups;
}
