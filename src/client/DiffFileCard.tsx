"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchRepositoryFile, postReply } from "./api";
import { GitHubDiff, usePierreDiffFile, type DiffMode } from "./GitHubDiff";
import { ThreadBlock } from "./ThreadBlock";
import { fileAnchorId } from "./fileAnchor";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { ChangedFile, CommentThread, FileContent } from "../shared/types";
import type { UiTheme } from "./useSystemTheme";

export { fileAnchorId };

function commentLabel(thread: CommentThread): string {
  const loc = thread.location;
  return loc ? `${loc.relativeFileVersion} ${loc.filePosition}` : "";
}

function textOf(content: FileContent | undefined, needed: boolean): string | null | undefined {
  if (!needed) return null;
  if (!content || content.kind !== "text") return undefined;
  return content.content;
}

export function DiffFileCard({
  repo,
  prId,
  file,
  beforeCommit,
  afterCommit,
  commentBeforeCommit,
  threads,
  mode,
  theme,
  collapsed,
  onToggle,
  commentable,
}: {
  repo: string;
  prId: string;
  file: ChangedFile;
  beforeCommit: string;
  afterCommit: string;
  commentBeforeCommit?: string;
  threads: CommentThread[];
  mode: DiffMode;
  theme: UiTheme;
  collapsed: boolean;
  onToggle: () => void;
  commentable: boolean;
}) {
  const needBefore = file.changeType !== "A"; // 追加ファイルは before 無し
  const needAfter = file.changeType !== "D"; // 削除ファイルは after 無し

  // 折畳中のカードは GetFile を呼ばない。既定は全展開（GitHub と同じ）なので初期表示では
  // 展開分を取得する。巨大 PR では「すべて折りたたむ」で取得を抑止できる。
  const beforeQ = useQuery({
    queryKey: ["file", repo, prId, file.path, beforeCommit],
    queryFn: () => fetchRepositoryFile(repo, beforeCommit, file.path),
    enabled: !collapsed && needBefore,
  });
  const afterQ = useQuery({
    queryKey: ["file", repo, prId, file.path, afterCommit],
    queryFn: () => fetchRepositoryFile(repo, afterCommit, file.path),
    enabled: !collapsed && needAfter,
  });

  const { t } = useT();
  const qc = useQueryClient();
  const reply = useMutation({
    mutationFn: (p: { inReplyTo: string; content: string }) => postReply(repo, prId, p),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comments", repo, prId] }),
  });
  // このファイルに紐づくインラインスレッド（差分が描画できない場合の消失防止に使う）
  const fileThreads = threads.filter((th) => th.location?.filePath === file.path);
  const beforeText = textOf(beforeQ.data, needBefore);
  const afterText = textOf(afterQ.data, needAfter);
  const diffFile = usePierreDiffFile(file.path, beforeText, afterText, beforeCommit, afterCommit);
  const additions = diffFile?.hunks.reduce((n, hunk) => n + hunk.additionLines, 0) ?? 0;
  const deletions = diffFile?.hunks.reduce((n, hunk) => n + hunk.deletionLines, 0) ?? 0;

  const loading =
    !collapsed && ((needBefore && beforeQ.isPending) || (needAfter && afterQ.isPending));
  const err = beforeQ.error ?? afterQ.error;
  const unrenderable =
    (beforeQ.data && beforeQ.data.kind !== "text") || (afterQ.data && afterQ.data.kind !== "text");
  const binary = beforeQ.data?.kind === "binary" || afterQ.data?.kind === "binary";

  return (
    <div className={collapsed ? "diff-card collapsed" : "diff-card"} id={fileAnchorId(file.path)}>
      <div className="diff-card-header">
        <button type="button" className="fold-btn" onClick={onToggle}>
          {collapsed ? "▸" : "▾"}
        </button>
        <span className={`change-badge ${file.changeType}`}>{file.changeType}</span>
        <span className="path">{file.path}</span>
        <span className="spacer" />
        {diffFile && !collapsed ? (
          <>
            <span className="additions">+{additions}</span>
            <span className="deletions">−{deletions}</span>
          </>
        ) : null}
      </div>
      {collapsed ? null : (
        <div className="diff-card-body">
          {loading ? <p className="diff-card-note">{t("diff.fileLoading")}</p> : null}
          {err ? (
            <p className="diff-card-note error-text">
              {t("common.errorWith", { msg: apiErrorMessage(err, t) })}
            </p>
          ) : null}
          {unrenderable ? (
            <>
              <p className="diff-card-note">
                {binary ? t("diff.binaryNote") : t("diff.tooLargeNote")}
              </p>
              {/* 差分が出せなくても、このファイルのコメントは消さずに表示する */}
              {fileThreads.map((th) => (
                <ThreadBlock
                  key={th.comments[0]?.commentId ?? "empty"}
                  label={commentLabel(th)}
                  thread={th}
                  disabled={reply.isPending}
                  onReply={(content) => {
                    const rootId = th.comments[0]?.commentId;
                    return rootId
                      ? reply.mutateAsync({ inReplyTo: rootId, content })
                      : Promise.resolve();
                  }}
                />
              ))}
            </>
          ) : null}
          {!loading && !err && !unrenderable && diffFile ? (
            <GitHubDiff
              repo={repo}
              prId={prId}
              filePath={file.path}
              diffFile={diffFile}
              threads={threads}
              mode={mode}
              theme={theme}
              beforeCommit={beforeCommit}
              afterCommit={afterCommit}
              commentBeforeCommit={commentBeforeCommit}
              commentable={commentable}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
