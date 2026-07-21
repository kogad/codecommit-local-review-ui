"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postComment } from "./api";
import { useT } from "./i18n/useT";
import { useDraft } from "./useDraft";
import { draftKey } from "./drafts";
import { apiErrorMessage } from "./i18n/errors";

// GitHub の「Add a comment」ボックス相当。PR 全体コメントの投稿には
// PR 本来の destination×source 対が要るため、呼び出し側が overall 差分の
// commit 対を渡す。
export function AddCommentForm({
  repo,
  prId,
  beforeCommit,
  afterCommit,
}: {
  repo: string;
  prId: string;
  beforeCommit: string;
  afterCommit: string;
}) {
  const { t } = useT();
  const qc = useQueryClient();
  const { text, setText, clear } = useDraft(draftKey.conversation(repo, prId));
  const general = useMutation({
    mutationFn: (content: string) =>
      postComment(repo, prId, {
        content,
        beforeCommitId: beforeCommit,
        afterCommitId: afterCommit,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comments", repo, prId] });
      clear();
    },
  });

  return (
    <form
      className="add-comment-box"
      onSubmit={(e) => {
        e.preventDefault();
        const v = text.trim();
        if (v) general.mutate(v);
      }}
    >
      <textarea
        rows={4}
        value={text}
        disabled={general.isPending}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("conversation.placeholder")}
      />
      <div className="add-comment-actions">
        {general.error ? (
          <span className="error-text">{apiErrorMessage(general.error, t)}</span>
        ) : null}
        <button className="gh-btn gh-btn-primary" type="submit" disabled={general.isPending}>
          {t("comment.submit")}
        </button>
      </div>
    </form>
  );
}
