"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments, fetchPull } from "./api";
import { ApprovalBar } from "./ApprovalBar";
import { Avatar } from "./Avatar";
import { AddCommentForm } from "./AddCommentForm";
import { ConversationSection } from "./ConversationSection";
import { MergeBar } from "./MergeBar";
import { participantNames } from "./participants";
import { formatDate } from "./dates";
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

// PR 本文（description）。GitHub の PR 先頭の吹き出し（アバター + 「author が date に
// コメント」ヘッダー + 本文）と同じ見た目にしつつ、会話タイムライン（縦線）の外＝上に
// 置き、その下に会話がぶら下がる形にする。返信欄は持たない。
function PrDescription({ repo, prId }: { repo: string; prId: string }) {
  const { t, locale } = useT();
  const { data } = useQuery({
    queryKey: ["pull", repo, prId],
    queryFn: () => fetchPull(repo, prId),
  });
  const pr = data?.pullRequest;
  if (!pr) return null;
  const author = pr.authorArn?.split("/").pop() ?? "unknown";
  const date = formatDate(pr.creationDate, locale);
  return (
    <div className="timeline-item pr-description">
      <Avatar name={author} size={40} />
      <div className="thread">
        <div className="comment-root">
          <div className="bubble-head">
            <strong>{author}</strong>{" "}
            <span className="comment-date">
              {date ? t("conv.commented.with", { date }) : t("conv.commented.plain")}
            </span>
          </div>
          <div className="comment-body">
            {pr.description ? (
              pr.description
            ) : (
              <span className="no-description">{t("conv.noDescription")}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Conversation タブ: GitHub と同じ2カラム。左はタイムライン（PR本文＋PR全体コメント＋
// コードへのレビュースレッド）→ タイムライン外にマージボックス → コメント投稿。
// 右はサイドバー（Reviewers/Participants）。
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
        <PrDescription repo={repo} prId={prId} />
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
        </div>
        {/* マージボックスはコメントの字下げから外し、本文カラム全幅で置く（コメントと区別）。 */}
        <div className="merge-section">
          <MergeBar repo={repo} prId={prId} />
        </div>
        {/* 投稿欄はタイムライン（縦線）の外だが、左端はコメントカードに揃える。 */}
        {diffQ.data ? (
          <div className="conv-after-timeline">
            <AddCommentForm
              repo={repo}
              prId={prId}
              beforeCommit={diffQ.data.beforeCommit}
              afterCommit={diffQ.data.afterCommit}
            />
          </div>
        ) : null}
      </div>
      <aside className="conv-sidebar">
        <ApprovalBar repo={repo} prId={prId} />
        <ParticipantsSection threads={threads} />
      </aside>
    </div>
  );
}
