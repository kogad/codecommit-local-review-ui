"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import { ThreadBlock } from "./ThreadBlock";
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
  const generalThreads = threads.filter((t) => !t.location);

  return (
    <section className="conversation">
      <h2>会話（PR全体）</h2>
      {generalThreads.length === 0 ? (
        <p className="diff-card-note">まだ全体コメントはありません。</p>
      ) : null}
      {generalThreads.map((t) => (
        <ThreadBlock
          key={t.comments[0]?.commentId ?? "empty"}
          thread={t}
          disabled={reply.isPending}
          onReply={(content) => {
            const rootId = t.comments[0]?.commentId;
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
          placeholder="PR全体へのコメント"
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
          <button className="gh-btn active" type="submit" disabled={general.isPending}>
            コメント
          </button>
        </div>
      </form>
      {general.error ? <p className="error-text">{(general.error as Error).message}</p> : null}
      {reply.error ? <p className="error-text">{(reply.error as Error).message}</p> : null}
    </section>
  );
}
