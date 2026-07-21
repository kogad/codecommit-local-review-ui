"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments } from "./api";
import { ConversationSection } from "./ConversationSection";
import { MergeBar } from "./MergeBar";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";

// Conversation タブ: PR 全体コメント＋コードへの全レビュースレッド（スニペット付き）と Merge。
// PR 全体コメント投稿には PR 本来の destination×source 対が要るため overall 差分を使う。
// 同じコメントは Files changed にインライン表示もされる（GitHub 同様、タブが別なので二重表示なし）。
export function ConversationTab({ repo, prId }: { repo: string; prId: string }) {
  const { t } = useT();
  const diffQ = useQuery({
    queryKey: ["diffs", repo, prId, "all"],
    queryFn: () => fetchDifferences(repo, prId),
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });

  return (
    <>
      {diffQ.isPending ? <p className="diff-card-note">{t("pr.filesLoading")}</p> : null}
      {diffQ.error ? (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(diffQ.error, t) })}
        </div>
      ) : null}
      {diffQ.data ? (
        <ConversationSection
          repo={repo}
          prId={prId}
          threads={commentsQ.data?.threads ?? []}
          beforeCommit={diffQ.data.beforeCommit}
          afterCommit={diffQ.data.afterCommit}
        />
      ) : null}
      <MergeBar repo={repo} prId={prId} />
    </>
  );
}
