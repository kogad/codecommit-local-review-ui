"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { ThreadBlock } from "./ThreadBlock";
import { useT } from "./i18n/useT";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import { apiErrorMessage } from "./i18n/errors";
import type { CommentThread } from "../shared/types";

export function ConversationSection({
  repo,
  prId,
  threads,
  renderedFilePaths,
  beforeCommit,
  afterCommit,
}: {
  repo: string;
  prId: string;
  threads: CommentThread[];
  renderedFilePaths: string[];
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
  // 現在の差分に描画先が無い location 付きスレッド（旧リビジョンや除外ファイル）が
  // どこにも出ず消えないよう、ここでフォールバック表示する。
  const orphanThreads = threads.filter(
    (th) => th.location && !renderedFilePaths.includes(th.location.filePath),
  );

  return (
    <section className="conversation">
      <h2>{t("conversation.title")}</h2>
      {generalThreads.length === 0 ? (
        <p className="diff-card-note">{t("conversation.empty")}</p>
      ) : null}
      {generalThreads.map((th) => (
        <ThreadBlock
          key={th.comments[0]?.commentId ?? "empty"}
          thread={th}
          disabled={reply.isPending}
          onReply={(content) => {
            const rootId = th.comments[0]?.commentId;
            return rootId ? reply.mutateAsync({ inReplyTo: rootId, content }) : Promise.resolve();
          }}
        />
      ))}
      {orphanThreads.length > 0 ? (
        <>
          <h3>{t("conversation.orphan")}</h3>
          {orphanThreads.map((th) => (
            <ThreadBlock
              key={th.comments[0]?.commentId ?? "empty"}
              label={`${th.location!.filePath} : ${th.location!.relativeFileVersion} ${th.location!.filePosition}`}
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
