"use client";

import { useRef, useLayoutEffect } from "react";
import { useT } from "./i18n/useT";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import { threadRangeMarker, stripRangeMarker, rootCommentId } from "../shared/comment-range";
import type { CommentThread } from "../shared/types";

function shortArn(arn?: string): string | undefined {
  return arn ? arn.split("/").pop() : undefined;
}

export function ThreadBlock({
  label,
  thread,
  onReply,
  disabled,
  hideRange,
}: {
  label?: string;
  thread: CommentThread;
  onReply: (content: string) => Promise<unknown>;
  disabled?: boolean;
  // Conversation ではカードヘッダーが範囲を示すので、バッジを重複表示しない（マーカー除去は維持）。
  hideRange?: boolean;
}) {
  const rootId = rootCommentId(thread.comments);
  const { text, setText, clear } = useDraft(rootId ? draftKey.reply(rootId) : null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useT();

  // 範囲コメントなら本文先頭のマーカーをバッジ化し、root の表示からは生マーカーを除く。
  const range = threadRangeMarker(thread);
  const markerRootId = range ? rootId : undefined;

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
      {range && !hideRange ? (
        <div className="thread-range">
          📌 L{range.start}–L{range.end} ({range.side})
        </div>
      ) : null}
      {thread.comments.map((c) => (
        <div key={c.commentId} className={c.inReplyTo ? "thread-comment reply" : "thread-comment"}>
          {c.authorArn ? <strong>{shortArn(c.authorArn)}: </strong> : null}
          {c.commentId === markerRootId ? stripRangeMarker(c.content) : c.content}
        </div>
      ))}
      <form
        className="thread-form"
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (v) {
            void onReply(v)
              .then(() => clear())
              .catch(() => {});
          }
        }}
      >
        {/* textarea なら Enter は改行になり、フォーム送信もしない（送信はボタンのみ）。 */}
        <textarea
          ref={taRef}
          rows={2}
          value={text}
          disabled={disabled}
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
