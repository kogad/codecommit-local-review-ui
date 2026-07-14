"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { ThreadBlock } from "./ThreadBlock";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { CommentThread } from "../shared/types";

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
  const general = useMutation({
    mutationFn: (content: string) =>
      postComment(repo, prId, {
        content,
        beforeCommitId: beforeCommit,
        afterCommitId: afterCommit,
      }),
    onSuccess: invalidate,
  });
  const [text, setText] = useState("");
  const { t } = useT();
  const generalThreads = threads.filter((th) => !th.location);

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
            if (rootId) reply.mutate({ inReplyTo: rootId, content });
          }}
        />
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            general.mutate(v);
            setText("");
          }
        }}
      >
        <textarea
          rows={3}
          value={text}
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
