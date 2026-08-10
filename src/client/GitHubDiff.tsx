"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileDiff, type DiffLineAnnotation, type FileDiffMetadata } from "@pierre/diffs/react";
import { parseDiffFromFile, type FileDiffOptions, type SelectedLineRange } from "@pierre/diffs";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { sideToRelativeFileVersion } from "../shared/comment-position";
import { prependRangeMarker, rootCommentId, type RangeSide } from "../shared/comment-range";
import { ThreadBlock } from "./ThreadBlock";
import {
  commentSelection,
  threadLineAnnotations,
  type CommentSelection,
  type DiffMode,
  type ThreadAnnotation,
} from "./pierreDiff";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import type { CommentThread, RelativeFileVersion } from "../shared/types";
import type { UiTheme } from "./useSystemTheme";

export type { DiffMode } from "./pierreDiff";

// before/after 全文から Pierre の差分モデルを一度だけ構築し、表示と件数計算で共有する。
export function usePierreDiffFile(
  path: string,
  before: string | null | undefined,
  after: string | null | undefined,
  beforeCommit: string,
  afterCommit: string,
): FileDiffMetadata | null {
  return useMemo(() => {
    if (before === undefined || after === undefined || (before === null && after === null)) {
      return null;
    }
    return parseDiffFromFile(
      before === null
        ? null
        : { name: path, contents: before, cacheKey: `${beforeCommit}:${path}` },
      after === null ? null : { name: path, contents: after, cacheKey: `${afterCommit}:${path}` },
    );
  }, [path, before, after, beforeCommit, afterCommit]);
}

type ReviewAnnotation = ThreadAnnotation | { kind: "form"; selection: CommentSelection };

export function GitHubDiff({
  repo,
  prId,
  filePath,
  diffFile,
  threads,
  mode,
  theme,
  beforeCommit,
  afterCommit,
  commentable,
}: {
  repo: string;
  prId: string;
  filePath: string;
  diffFile: FileDiffMetadata;
  threads: CommentThread[];
  mode: DiffMode;
  theme: UiTheme;
  beforeCommit: string;
  afterCommit: string;
  commentable: boolean;
}) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["comments", repo, prId] });
  const reply = useMutation({
    mutationFn: (p: { inReplyTo: string; content: string }) => postReply(repo, prId, p),
    onSuccess: invalidate,
  });
  const [selectedLines, setSelectedLines] = useState<SelectedLineRange | null>(null);
  const threadAnnotations = useMemo(
    () => threadLineAnnotations(threads, filePath),
    [threads, filePath],
  );
  const selection = useMemo(() => commentSelection(selectedLines), [selectedLines]);
  const lineAnnotations = useMemo<DiffLineAnnotation<ReviewAnnotation>[]>(
    () => [
      ...threadAnnotations,
      ...(selection
        ? [
            {
              side: selection.annotationSide,
              lineNumber: selection.end,
              metadata: { kind: "form" as const, selection },
            },
          ]
        : []),
    ],
    [threadAnnotations, selection],
  );
  const selectLines = useCallback((range: SelectedLineRange | null) => {
    setSelectedLines(commentSelection(range) ? range : null);
  }, []);
  const options = useMemo<FileDiffOptions<ReviewAnnotation>>(
    () => ({
      diffStyle: mode,
      diffIndicators: "classic",
      disableFileHeader: true,
      hunkSeparators: "line-info-basic",
      themeType: theme,
      // コメントを折り畳み領域に隠さない。以前と同じく対象ファイルだけ全展開する。
      expandUnchanged: threadAnnotations.length > 0,
      enableLineSelection: commentable,
      enableGutterUtility: commentable,
      controlledSelection: true,
      onLineSelected: selectLines,
      onGutterUtilityClick: selectLines,
    }),
    [mode, theme, threadAnnotations.length, commentable, selectLines],
  );

  useEffect(() => {
    setSelectedLines(null);
  }, [diffFile, commentable]);

  return (
    <FileDiff<ReviewAnnotation>
      className="pierre-diff"
      fileDiff={diffFile}
      options={options}
      selectedLines={selectedLines}
      lineAnnotations={lineAnnotations}
      renderAnnotation={({ metadata }) =>
        metadata.kind === "form" ? (
          <InlineCommentForm
            repo={repo}
            prId={prId}
            filePath={filePath}
            relativeFileVersion={sideToRelativeFileVersion(
              metadata.selection.side === "new" ? "modified" : "original",
            )}
            side={metadata.selection.side}
            lineNumber={metadata.selection.end}
            fromLine={metadata.selection.start}
            beforeCommit={beforeCommit}
            afterCommit={afterCommit}
            onClose={() => setSelectedLines(null)}
            onPosted={invalidate}
          />
        ) : (
          <>
            {metadata.threads.map((thread) => (
              <ThreadBlock
                key={rootCommentId(thread.comments) ?? "empty"}
                thread={thread}
                disabled={reply.isPending}
                onReply={(content) => {
                  const rootId = rootCommentId(thread.comments);
                  return rootId
                    ? reply.mutateAsync({ inReplyTo: rootId, content })
                    : Promise.resolve();
                }}
              />
            ))}
          </>
        )
      }
    />
  );
}

function InlineCommentForm({
  repo,
  prId,
  filePath,
  relativeFileVersion,
  side,
  lineNumber,
  fromLine,
  beforeCommit,
  afterCommit,
  onClose,
  onPosted,
}: {
  repo: string;
  prId: string;
  filePath: string;
  relativeFileVersion: RelativeFileVersion;
  side: RangeSide;
  lineNumber: number;
  fromLine: number;
  beforeCommit: string;
  afterCommit: string;
  onClose: () => void;
  onPosted: () => void;
}) {
  const start = Math.min(fromLine, lineNumber);
  const end = Math.max(fromLine, lineNumber);
  const isRange = start !== end;
  const { text, setText, clear } = useDraft(
    isRange
      ? draftKey.inlineRange(
          repo,
          prId,
          beforeCommit,
          afterCommit,
          filePath,
          relativeFileVersion,
          start,
          end,
        )
      : draftKey.inline(
          repo,
          prId,
          beforeCommit,
          afterCommit,
          filePath,
          relativeFileVersion,
          lineNumber,
        ),
  );
  const { t } = useT();
  const mutation = useMutation({
    mutationFn: (content: string) =>
      postComment(repo, prId, {
        content: prependRangeMarker(content, { start, end, side }),
        beforeCommitId: beforeCommit,
        afterCommitId: afterCommit,
        location: { filePath, filePosition: end, relativeFileVersion },
      }),
    onSuccess: () => {
      clear();
      onPosted();
      onClose();
    },
  });
  return (
    <form
      className="widget-form pierre-comment-form"
      onSubmit={(e) => {
        e.preventDefault();
        const v = text.trim();
        if (v) mutation.mutate(v);
      }}
    >
      <div>
        {isRange
          ? t("comment.atRange", { path: filePath, version: relativeFileVersion, start, end })
          : t("comment.at", { path: filePath, version: relativeFileVersion, line: lineNumber })}
      </div>
      <textarea
        rows={2}
        value={text}
        disabled={mutation.isPending}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row">
        {mutation.error ? (
          <span className="error-text">{apiErrorMessage(mutation.error, t)}</span>
        ) : null}
        <button type="button" className="gh-btn" onClick={onClose}>
          {t("comment.cancel")}
        </button>
        <button type="submit" className="gh-btn active" disabled={mutation.isPending}>
          {t("comment.submit")}
        </button>
      </div>
    </form>
  );
}
