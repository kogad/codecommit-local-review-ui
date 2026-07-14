"use client";

import { useState } from "react";
import { useT } from "./i18n/useT";
import type { CommentThread } from "../shared/types";

function shortArn(arn?: string): string | undefined {
  return arn ? arn.split("/").pop() : undefined;
}

export function ThreadBlock({
  label,
  thread,
  onReply,
  disabled,
}: {
  label?: string;
  thread: CommentThread;
  onReply: (content: string) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const { t } = useT();
  return (
    <div className="thread">
      {label ? <div className="thread-meta">{label}</div> : null}
      {thread.comments.map((c) => (
        <div key={c.commentId} className={c.inReplyTo ? "thread-comment reply" : "thread-comment"}>
          {c.authorArn ? <strong>{shortArn(c.authorArn)}: </strong> : null}
          {c.content}
        </div>
      ))}
      <form
        className="thread-form"
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            onReply(v);
            setText("");
          }
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("comment.reply")}
          onKeyDown={(e) => {
            // Enter（日本語変換の確定含む）でフォーム送信しない。送信はボタンのみ。
            if (e.key === "Enter") e.preventDefault();
          }}
        />
        <button className="gh-btn" type="submit" disabled={disabled}>
          {t("comment.reply")}
        </button>
      </form>
    </div>
  );
}
