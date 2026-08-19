import { describe, expect, it } from "vitest";
import { commentSelection, threadLineAnnotations } from "./pierreDiff";
import type { CommentThread } from "../shared/types";

function thread(filePath: string, filePosition: number, relativeFileVersion: "AFTER" | "BEFORE") {
  return {
    location: { filePath, filePosition, relativeFileVersion },
    comments: [],
  } as CommentThread;
}

describe("threadLineAnnotations", () => {
  it("同じ側・行のスレッドを1つの annotation にまとめる", () => {
    const a = thread("src/a.ts", 12, "AFTER");
    const b = thread("src/a.ts", 12, "AFTER");
    const old = thread("src/a.ts", 4, "BEFORE");
    const other = thread("src/b.ts", 12, "AFTER");

    expect(threadLineAnnotations([a, b, old, other], "src/a.ts")).toEqual([
      {
        side: "additions",
        lineNumber: 12,
        metadata: { kind: "threads", threads: [a, b] },
      },
      {
        side: "deletions",
        lineNumber: 4,
        metadata: { kind: "threads", threads: [old] },
      },
    ]);
  });
});

describe("commentSelection", () => {
  it("逆向きの同一側選択を昇順へ正規化する", () => {
    expect(commentSelection({ start: 8, end: 3, side: "deletions" })).toEqual({
      start: 3,
      end: 8,
      side: "old",
      annotationSide: "deletions",
    });
  });

  it("CodeCommitで表現できない両側をまたぐ選択を拒否する", () => {
    expect(
      commentSelection({
        start: 3,
        end: 8,
        side: "deletions",
        endSide: "additions",
      }),
    ).toBeNull();
  });

  it("表示baseとコメントbaseが違う場合は旧側の選択を拒否する", () => {
    expect(commentSelection({ start: 3, end: 3, side: "deletions" }, false)).toBeNull();
    expect(commentSelection({ start: 3, end: 3, side: "additions" }, false)?.side).toBe("new");
  });
});
