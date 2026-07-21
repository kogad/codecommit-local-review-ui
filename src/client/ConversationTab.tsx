"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments } from "./api";
import { ApprovalBar } from "./ApprovalBar";
import { Avatar } from "./Avatar";
import { AddCommentForm } from "./AddCommentForm";
import { ConversationSection } from "./ConversationSection";
import { MergeBar } from "./MergeBar";
import { participantNames } from "./participants";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { CommentThread } from "../shared/types";

function ParticipantsSection({ threads }: { threads: CommentThread[] }) {
  const { t } = useT();
  const names = participantNames(threads);
  if (names.length === 0) return null;
  return (
    <section className="sidebar-section">
      <h3 className="sidebar-title">{t("sidebar.participants", { n: names.length })}</h3>
      <div className="participants-row">
        {names.map((n) => (
          <Avatar key={n} name={n} size={26} />
        ))}
      </div>
    </section>
  );
}

// Conversation タブ: GitHub と同じ2カラム。左はタイムライン（PR全体コメント＋コードへの
// レビュースレッド）→ マージボックス → コメント投稿。右はサイドバー（Reviewers/Participants）。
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
  const threads = commentsQ.data?.threads ?? [];

  return (
    <div className="conv-layout">
      <div className="conv-main">
        {diffQ.isPending ? <p className="diff-card-note">{t("pr.filesLoading")}</p> : null}
        {diffQ.error ? (
          <div className="banner-error">
            {t("common.errorWith", { msg: apiErrorMessage(diffQ.error, t) })}
          </div>
        ) : null}
        <div className="conv-timeline">
          {diffQ.data ? (
            <ConversationSection
              repo={repo}
              prId={prId}
              threads={threads}
              beforeCommit={diffQ.data.beforeCommit}
              afterCommit={diffQ.data.afterCommit}
            />
          ) : null}
          <div className="timeline-item">
            <MergeBar repo={repo} prId={prId} />
          </div>
          {diffQ.data ? (
            <div className="timeline-item">
              <AddCommentForm
                repo={repo}
                prId={prId}
                beforeCommit={diffQ.data.beforeCommit}
                afterCommit={diffQ.data.afterCommit}
              />
            </div>
          ) : null}
        </div>
      </div>
      <aside className="conv-sidebar">
        <ApprovalBar repo={repo} prId={prId} />
        <ParticipantsSection threads={threads} />
      </aside>
    </div>
  );
}
