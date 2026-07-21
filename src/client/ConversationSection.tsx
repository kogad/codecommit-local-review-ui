"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { ThreadBlock } from "./ThreadBlock";
import { RangeSnippet } from "./RangeSnippet";
import { useT } from "./i18n/useT";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import { apiErrorMessage } from "./i18n/errors";
import { threadRangeMarker, rootCommentId } from "../shared/comment-range";
import type { CommentThread } from "../shared/types";

// GitHub の Conversation タブ相当。PR 全体コメントに加え、コードへのレビュースレッドを
// すべて集約し、各スレッドに参照行のスニペットを引用する（Files changed のインライン表示
// とは別面。タブが分かれるので画面上の二重表示は無い）。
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
  const { text, setText, clear } = useDraft(draftKey.conversation(repo, prId));
  const reply = useMutation({
    mutationFn: (p: { inReplyTo: string; content: string }) => postReply(repo, prId, p),
    onSuccess: invalidate,
  });
  const general = useMutation({
    mutationFn: (content: string) =>
      postComment(repo, prId, {
        content,
        beforeCommitId: beforeCommit,
        afterCommitId: afterCommit,
      }),
    onSuccess: () => {
      invalidate();
      clear();
    },
  });
  const { t } = useT();

  const generalThreads = threads.filter((th) => !th.location);
  const locatedThreads = threads.filter((th) => th.location);

  const onReplyTo = (th: CommentThread) => (content: string) => {
    const rootId = rootCommentId(th.comments);
    return rootId ? reply.mutateAsync({ inReplyTo: rootId, content }) : Promise.resolve();
  };

  return (
    <section className="conversation">
      <h2>{t("conversation.title")}</h2>
      {generalThreads.length === 0 && locatedThreads.length === 0 ? (
        <p className="diff-card-note">{t("conversation.empty")}</p>
      ) : null}

      {generalThreads.map((th) => (
        <ThreadBlock
          key={th.comments[0]?.commentId ?? "empty"}
          thread={th}
          disabled={reply.isPending}
          onReply={onReplyTo(th)}
        />
      ))}

      {locatedThreads.length > 0 ? (
        <>
          <h3>{t("conversation.located")}</h3>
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
              <div className="conv-located" key={th.comments[0]?.commentId ?? "empty"}>
                <div className="conv-located-head">
                  <span className="conv-file">{loc.filePath}</span>
                  <span className="conv-lines">
                    {lineLabel} ({side})
                  </span>
                </div>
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
            );
          })}
        </>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) general.mutate(v);
        }}
      >
        <textarea
          rows={3}
          value={text}
          disabled={general.isPending}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("conversation.placeholder")}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
          <button className="gh-btn active" type="submit" disabled={general.isPending}>
            {t("comment.submit")}
          </button>
        </div>
      </form>
      {general.error ? <p className="error-text">{apiErrorMessage(general.error, t)}</p> : null}
      {reply.error ? <p className="error-text">{apiErrorMessage(reply.error, t)}</p> : null}
    </section>
  );
}
