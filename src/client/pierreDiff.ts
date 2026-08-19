import type { DiffLineAnnotation, SelectedLineRange } from "@pierre/diffs/react";
import type { CommentThread } from "../shared/types";

export type DiffMode = "unified" | "split";

export type ThreadAnnotation = {
  kind: "threads";
  threads: CommentThread[];
};

export type CommentSelection = {
  start: number;
  end: number;
  side: "old" | "new";
  annotationSide: "deletions" | "additions";
};

export function threadLineAnnotations(
  threads: CommentThread[],
  path: string,
): DiffLineAnnotation<ThreadAnnotation>[] {
  const grouped = new Map<string, DiffLineAnnotation<ThreadAnnotation>>();
  for (const thread of threads) {
    const location = thread.location;
    if (!location || location.filePath !== path) continue;
    const side = location.relativeFileVersion === "AFTER" ? "additions" : "deletions";
    const key = `${side}:${location.filePosition}`;
    const annotation = grouped.get(key);
    if (annotation) annotation.metadata.threads.push(thread);
    else {
      grouped.set(key, {
        side,
        lineNumber: location.filePosition,
        metadata: { kind: "threads", threads: [thread] },
      });
    }
  }
  return [...grouped.values()];
}

export function commentSelection(
  range: SelectedLineRange | null,
  beforeSideCommentable = true,
): CommentSelection | null {
  if (!range?.side) return null;
  const endSide = range.endSide ?? range.side;
  if (endSide !== range.side) return null;
  if (!beforeSideCommentable && range.side === "deletions") return null;
  return {
    start: Math.min(range.start, range.end),
    end: Math.max(range.start, range.end),
    side: range.side === "additions" ? "new" : "old",
    annotationSide: range.side,
  };
}
