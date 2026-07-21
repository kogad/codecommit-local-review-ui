"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postReply } from "./api";
import { Avatar } from "./Avatar";
import { ThreadBlock } from "./ThreadBlock";
import { RangeSnippet } from "./RangeSnippet";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import { threadRangeMarker, rootCommentId } from "../shared/comment-range";
import type { CommentThread } from "../shared/types";

function rootAuthor(th: CommentThread): string | undefined {
  return th.comments[0]?.authorArn?.split("/").pop();
}

// GitHub の Conversation タブのタイムライン相当。PR 全体コメントの吹き出しと、
// コードへのレビュースレッドカード（参照行のスニペット引用付き）を縦に並べる。
// 左に 40px のアバター列（縦線つき）を置き、GitHub と同じ位置関係にする。
export function ConversationSection({
  repo,
  prId,
  threads,
  beforeCommit,
  afterCommit,
}: {
  repo: string;
  prId: string;
  threads: CommentThread[];
  beforeCommit: string;
  afterCommit: string;
}) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["comments", repo, prId] });
  const reply = useMutation({
    mutationFn: (p: { inReplyTo: string; content: string }) => postReply(repo, prId, p),
    onSuccess: invalidate,
  });
  const { t } = useT();

  const generalThreads = threads.filter((th) => !th.location);
  const locatedThreads = threads.filter((th) => th.location);

  const onReplyTo = (th: CommentThread) => (content: string) => {
    const rootId = rootCommentId(th.comments);
    return rootId ? reply.mutateAsync({ inReplyTo: rootId, content }) : Promise.resolve();
  };

  return (
    <>
      {generalThreads.length === 0 && locatedThreads.length === 0 ? (
        <p className="diff-card-note">{t("conversation.empty")}</p>
      ) : null}

      {generalThreads.map((th) => (
        <div className="timeline-item" key={th.comments[0]?.commentId ?? "empty"}>
          <Avatar name={rootAuthor(th)} size={40} />
          <ThreadBlock thread={th} disabled={reply.isPending} onReply={onReplyTo(th)} bubble />
        </div>
      ))}

      {locatedThreads.map((th) => {
        const loc = th.location!;
        const range = threadRangeMarker(th);
        const side = loc.relativeFileVersion === "AFTER" ? "new" : "old";
        const start = range ? range.start : loc.filePosition;
        const end = range ? range.end : loc.filePosition;
        // スニペットはコメント作成時点の commit 対で取得する（旧リビジョンの誤参照を防ぐ）。
        const before = th.beforeCommitId ?? beforeCommit;
        const after = th.afterCommitId ?? afterCommit;
        const lineLabel = start === end ? `L${start}` : `L${start}–L${end}`;
        return (
          <div className="timeline-item" key={th.comments[0]?.commentId ?? "empty"}>
            <Avatar name={rootAuthor(th)} size={40} />
            <div className="conv-located">
              <div className="conv-located-head">
                <span className="conv-file">{loc.filePath}</span>
              </div>
              <div className="conv-lines-row">{t("conv.onLines", { range: lineLabel, side })}</div>
              <RangeSnippet
                repo={repo}
                prId={prId}
                path={loc.filePath}
                side={side}
                start={start}
                end={end}
                beforeCommit={before}
                afterCommit={after}
              />
              <ThreadBlock
                thread={th}
                disabled={reply.isPending}
                onReply={onReplyTo(th)}
                hideRange
              />
            </div>
          </div>
        );
      })}
      {reply.error ? <p className="error-text">{apiErrorMessage(reply.error, t)}</p> : null}
    </>
  );
}
