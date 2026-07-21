"use client";

import { useMemo, useEffect } from "react";
import {
  DiffViewWithMultiSelect,
  DiffModeEnum,
  SplitSide,
  getLang,
  checkCurrentLineIsHidden,
} from "@git-diff-view/react";
import { generateDiffFile } from "@git-diff-view/file";
import "@git-diff-view/react/styles/diff-view.css";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { sideToRelativeFileVersion } from "../shared/comment-position";
import { prependRangeMarker, rootCommentId, type RangeSide } from "../shared/comment-range";
import { ThreadBlock } from "./ThreadBlock";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import type { CommentThread, RelativeFileVersion } from "../shared/types";
import type { UiTheme } from "./useSystemTheme";

export type DiffFileInstance = ReturnType<typeof generateDiffFile>;

// before/after 全文から DiffFile を構築する。テーマ変更時は再生成が必要
// （initTheme はハイライト AST に影響するため useMemo のキーに theme を含める）。
export function useGitHubDiffFile(
  path: string,
  before: string | null,
  after: string | null,
  theme: UiTheme,
): DiffFileInstance | null {
  return useMemo(() => {
    if (before === null || after === null) return null;
    const lang = getLang(path) ?? "plaintext";
    const file = generateDiffFile(path, before, path, after, lang, lang);
    file.initTheme(theme);
    file.init();
    file.buildSplitDiffLines();
    file.buildUnifiedDiffLines();
    return file;
  }, [path, before, after, theme]);
}

// CodeCommit スレッドを @git-diff-view の extendData（side × 実ファイル行番号）へ。
// BEFORE=old(destination) / AFTER=new(source) — filePosition は 1 始まりの実ファイル行。
function buildExtendData(threads: CommentThread[], path: string) {
  const oldFile: Record<string, { data: CommentThread[] }> = {};
  const newFile: Record<string, { data: CommentThread[] }> = {};
  for (const t of threads) {
    const loc = t.location;
    if (!loc || loc.filePath !== path) continue;
    const bucket = loc.relativeFileVersion === "AFTER" ? newFile : oldFile;
    const key = String(loc.filePosition);
    bucket[key] ??= { data: [] };
    bucket[key].data.push(t);
  }
  return { oldFile, newFile };
}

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
  diffFile: DiffFileInstance;
  threads: CommentThread[];
  mode: DiffModeEnum;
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

  const extendData = useMemo(() => buildExtendData(threads, filePath), [threads, filePath]);

  // @git-diff-view は hunk 外の未変更行を折り畳み、その行の extend 行（スレッド）を描画しない。
  // コメント行が隠れている場合は全展開して、コメントが見えなくならないようにする。
  useEffect(() => {
    const hasHidden = threads.some((th) => {
      const loc = th.location;
      if (!loc || loc.filePath !== filePath) return false;
      const side = loc.relativeFileVersion === "AFTER" ? SplitSide.new : SplitSide.old;
      const hidden = checkCurrentLineIsHidden(diffFile, loc.filePosition, side);
      return hidden.split || hidden.unified;
    });
    if (hasHidden) {
      diffFile.onAllExpand("split");
      diffFile.onAllExpand("unified");
    }
  }, [diffFile, threads, filePath]);

  return (
    <DiffViewWithMultiSelect<CommentThread[]>
      diffFile={diffFile}
      diffViewMode={mode}
      diffViewTheme={theme}
      diffViewHighlight
      diffViewWrap={false}
      diffViewFontSize={14}
      diffViewAddWidget={commentable}
      enableMultiSelect={commentable}
      renderWidgetLine={({ side, lineNumber, fromLineNumber, onClose }) => (
        <InlineCommentForm
          repo={repo}
          prId={prId}
          filePath={filePath}
          relativeFileVersion={sideToRelativeFileVersion(
            side === SplitSide.new ? "modified" : "original",
          )}
          side={side === SplitSide.new ? "new" : "old"}
          lineNumber={lineNumber}
          fromLine={fromLineNumber}
          beforeCommit={beforeCommit}
          afterCommit={afterCommit}
          onClose={onClose}
          onPosted={invalidate}
        />
      )}
      extendData={extendData}
      renderExtendLine={({ data }) => (
        <>
          {(data ?? []).map((t) => (
            <ThreadBlock
              key={t.comments[0]?.commentId ?? "empty"}
              thread={t}
              disabled={reply.isPending}
              onReply={(content) => {
                const rootId = rootCommentId(t.comments);
                return rootId
                  ? reply.mutateAsync({ inReplyTo: rootId, content })
                  : Promise.resolve();
              }}
            />
          ))}
        </>
      )}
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
  // 範囲の始端/終端。コメントは終端行（lineNumber）にアンカーする（GitHub 準拠）。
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
        location: { filePath, filePosition: lineNumber, relativeFileVersion },
      }),
    onSuccess: () => {
      clear();
      onPosted();
      onClose();
    },
  });
  return (
    <form
      className="widget-form"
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
