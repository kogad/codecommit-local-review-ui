"use client";

import { useState, useRef, useLayoutEffect } from "react";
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
  onReply: (content: string) => Promise<unknown>;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useT();

  // 入力内容に追従して高さを自動調整する（最短2行は CSS の min-height で担保）。
  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [text]);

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
            void onReply(v).catch(() => {});
            setText("");
          }
        }}
      >
        {/* textarea なら Enter は改行になり、フォーム送信もしない（送信はボタンのみ）。 */}
        <textarea
          ref={taRef}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("comment.reply")}
        />
        <button className="gh-btn" type="submit" disabled={disabled}>
          {t("comment.reply")}
        </button>
      </form>
    </div>
  );
}
