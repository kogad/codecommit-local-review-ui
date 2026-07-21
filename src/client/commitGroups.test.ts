import { describe, it, expect } from "vitest";
import { groupCommitsByDate } from "./commitGroups";
import type { PrCommit } from "../shared/types";

const commit = (id: string, date?: string): PrCommit => ({ commitId: id, message: id, date });

describe("groupCommitsByDate", () => {
  it("同じ日付ラベルのコミットを順序を保って束ねる", () => {
    const groups = groupCommitsByDate(
      [
        commit("a", "2026-07-21T10:00:00Z"),
        commit("b", "2026-07-21T09:00:00Z"),
        commit("c", "2026-07-20T09:00:00Z"),
      ],
      (iso) => iso!.slice(0, 10),
    );
    expect(groups).toEqual([
      {
        label: "2026-07-21",
        commits: [commit("a", "2026-07-21T10:00:00Z"), commit("b", "2026-07-21T09:00:00Z")],
      },
      { label: "2026-07-20", commits: [commit("c", "2026-07-20T09:00:00Z")] },
    ]);
  });

  it("日付の無いコミットは label undefined の組になる", () => {
    const groups = groupCommitsByDate([commit("a")], () => undefined);
    expect(groups).toEqual([{ label: undefined, commits: [commit("a")] }]);
  });
});
