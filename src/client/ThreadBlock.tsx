"use client";

import { useRef, useLayoutEffect } from "react";
import { Avatar } from "./Avatar";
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
  bubble,
}: {
  label?: string;
  thread: CommentThread;
  onReply: (content: string) => Promise<unknown>;
  disabled?: boolean;
  // Conversation ではカードヘッダーが範囲を示すので、バッジを重複表示しない（マーカー除去は維持）。
  hideRange?: boolean;
  // PR 全体コメント（タイムラインの吹き出し）: 先頭コメントを GitHub の
  // timeline-comment-header 風（グレーのバーに「name が date にコメント」）で表示する。
  bubble?: boolean;
}) {
  const rootId = rootCommentId(thread.comments);
  const { text, setText, clear } = useDraft(rootId ? draftKey.reply(rootId) : null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t, locale } = useT();

  // 範囲コメントなら本文先頭のマーカーをバッジ化し、root の表示からは生マーカーを除く。
  const range = threadRangeMarker(thread);
  const markerRootId = range ? rootId : undefined;

  const fmtDate = (d?: string) =>
    d
      ? new Date(d).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : undefined;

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
      {thread.comments.map((c, i) => {
        const name = shortArn(c.authorArn) ?? "unknown";
        const content = c.commentId === markerRootId ? stripRangeMarker(c.content) : c.content;
        const date = fmtDate(c.creationDate);
        if (bubble && i === 0) {
          return (
            <div key={c.commentId} className="comment-root">
              <div className="bubble-head">
                <strong>{name}</strong>{" "}
                <span className="comment-date">
                  {date ? t("conv.commented.with", { date }) : t("conv.commented.plain")}
                </span>
              </div>
              <div className="comment-body">{content}</div>
            </div>
          );
        }
        return (
          <div key={c.commentId} className="comment">
            <div className="comment-head">
              <Avatar name={name} size={20} />
              <strong>{name}</strong>
              {date ? <span className="comment-date">{date}</span> : null}
            </div>
            <div className="comment-body">{content}</div>
          </div>
        );
      })}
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
          rows={1}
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
