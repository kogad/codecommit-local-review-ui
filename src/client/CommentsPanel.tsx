"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment, postReply } from "./api";
import type { CommentThread } from "../shared/types";

export function CommentsPanel({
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

  const [generalText, setGeneralText] = useState("");
  const inline = threads.filter((t) => t.location);
  const generalThreads = threads.filter((t) => !t.location);

  return (
    <aside style={{ minWidth: "20rem", borderLeft: "1px solid #444", paddingLeft: "1rem" }}>
      <h2>コメント</h2>

      <h3>インライン</h3>
      {inline.length === 0 ? <p>なし</p> : null}
      {inline.map((t) => (
        <ThreadView
          key={`${t.location!.relativeFileVersion}:${t.location!.filePath}:${t.location!.filePosition}:${t.comments[0]?.commentId}`}
          label={`${t.location!.filePath} : ${t.location!.relativeFileVersion} ${t.location!.filePosition}行目`}
          thread={t}
          onReply={(content) => {
            const rootId = t.comments[0]?.commentId;
            if (rootId) reply.mutate({ inReplyTo: rootId, content });
          }}
        />
      ))}

      <h3>全体</h3>
      {generalThreads.map((t) => (
        <ThreadView
          key={t.comments[0]?.commentId}
          label="PR全体"
          thread={t}
          onReply={(content) => {
            const rootId = t.comments[0]?.commentId;
            if (rootId) reply.mutate({ inReplyTo: rootId, content });
          }}
        />
      ))}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (generalText.trim()) {
            general.mutate(generalText.trim());
            setGeneralText("");
          }
        }}
      >
        <textarea
          value={generalText}
          onChange={(e) => setGeneralText(e.target.value)}
          placeholder="PR全体へのコメント"
          rows={2}
          style={{ width: "100%" }}
        />
        <button type="submit" disabled={general.isPending}>
          投稿
        </button>
      </form>
    </aside>
  );
}

function ThreadView({
  label,
  thread,
  onReply,
}: {
  label: string;
  thread: CommentThread;
  onReply: (content: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <div style={{ marginBottom: "0.75rem", fontSize: "0.9rem" }}>
      <div style={{ color: "#8aa" }}>{label}</div>
      {thread.comments.map((c) => (
        <div key={c.commentId} style={{ marginLeft: c.inReplyTo ? "1rem" : 0 }}>
          {c.content}
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) {
            onReply(text.trim());
            setText("");
          }
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="返信"
          style={{ width: "80%" }}
        />
        <button type="submit">返信</button>
      </form>
    </div>
  );
}
