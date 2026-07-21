"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { DiffModeEnum } from "@git-diff-view/react";
import { fetchPrCommits, fetchDiffBetween } from "./api";
import { DiffPanel } from "./DiffPanel";
import { groupCommitsByDate } from "./commitGroups";
import { formatDate } from "./dates";
import { Octicon } from "./icons";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { UiTheme } from "./useSystemTheme";

function firstLine(message: string): string {
  return message.split("\n")[0];
}

// Commits タブ: コミット一覧（?commit= 無し）と、選択コミットの差分詳細（読取専用）。
// 未ロード時はローディング、不明 SHA は not-found を表示し、PR 全体差分を
// そのコミットとして誤表示しない。
export function CommitsTab({
  repo,
  prId,
  selectedCommit,
  theme,
  mode,
  setMode,
  collapsed,
  setCollapsed,
}: {
  repo: string;
  prId: string;
  selectedCommit: string | null;
  theme: UiTheme;
  mode: DiffModeEnum;
  setMode: (mode: DiffModeEnum) => void;
  collapsed: Record<string, boolean>;
  setCollapsed: Dispatch<SetStateAction<Record<string, boolean>>>;
}) {
  const { t, locale } = useT();
  const commitsQ = useQuery({
    queryKey: ["pr-commits", repo, prId],
    queryFn: () => fetchPrCommits(repo, prId),
  });
  const commits = commitsQ.data?.commits ?? [];
  const commit = commits.find((c) => c.commitId === selectedCommit) ?? null;
  const diffQ = useQuery({
    queryKey: ["diffs", repo, prId, commit?.commitId],
    queryFn: () => fetchDiffBetween(repo, commit!.parentId, commit!.commitId),
    enabled: commit !== null,
  });

  // --- 一覧ビュー ---
  if (selectedCommit === null) {
    if (commitsQ.isPending) return <p className="diff-card-note">{t("pr.filesLoading")}</p>;
    if (commitsQ.error) {
      return (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(commitsQ.error, t) })}
        </div>
      );
    }
    if (commits.length === 0) return <p className="diff-card-note">{t("commits.empty")}</p>;
    // GitHub の Commits タブ風: 日付見出し（Commits on <date>）ごとにカードを束ねる。
    const groups = groupCommitsByDate(commits, (iso) => formatDate(iso, locale));
    return (
      <div>
        {groups.map((g, gi) => (
          <div className="commit-date-group" key={g.label ?? `nodate-${gi}`}>
            <div className="commits-date-head">
              <Octicon name="git-commit" />
              {g.label ? t("commits.on", { date: g.label }) : t("tab.commits")}
            </div>
            <ul className="commit-cards">
              {g.commits.map((c) => (
                <li className="commit-card" key={c.commitId}>
                  <Link href={`?tab=commits&commit=${c.commitId}`} scroll={false}>
                    <span className="commit-card-main">
                      <span className="msg">{firstLine(c.message)}</span>
                      {c.authorName ? (
                        <span className="meta">
                          {t("commits.committed", { author: c.authorName })}
                        </span>
                      ) : null}
                    </span>
                    <code className="sha">{c.commitId.slice(0, 7)}</code>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  // --- 詳細ビュー（?commit= 指定あり）---
  if (commitsQ.isPending) return <p className="diff-card-note">{t("pr.filesLoading")}</p>;
  if (commitsQ.error) {
    return (
      <div className="banner-error">
        {t("common.errorWith", { msg: apiErrorMessage(commitsQ.error, t) })}
      </div>
    );
  }
  if (commit === null) {
    return (
      <div>
        <p className="diff-card-note">{t("commits.notFound")}</p>
        <Link href="?tab=commits" scroll={false} className="gh-btn">
          {t("commits.backToList")}
        </Link>
      </div>
    );
  }
  if (diffQ.isPending) return <p className="diff-card-note">{t("pr.filesLoading")}</p>;
  if (diffQ.error) {
    return (
      <div className="banner-error">
        {t("common.errorWith", { msg: apiErrorMessage(diffQ.error, t) })}
      </div>
    );
  }

  const body = commit.message.split("\n").slice(1).join("\n").trim();
  return (
    <DiffPanel
      repo={repo}
      prId={prId}
      files={diffQ.data.files}
      beforeCommit={diffQ.data.beforeCommit}
      afterCommit={diffQ.data.afterCommit}
      threads={[]}
      commentable={false}
      theme={theme}
      mode={mode}
      setMode={setMode}
      collapsed={collapsed}
      setCollapsed={setCollapsed}
      keyPrefix={commit.commitId}
      toolbarStart={
        <Link href="?tab=commits" scroll={false} className="gh-btn">
          {t("commits.backToList")}
        </Link>
      }
      info={
        <div className="commit-info">
          <div className="commit-msg">{firstLine(commit.message)}</div>
          <div className="meta">
            <code>{commit.commitId.slice(0, 7)}</code>
            {commit.authorName ? ` · ${commit.authorName}` : ""}
            {commit.date
              ? ` · ${new Date(commit.date).toLocaleString(locale === "ja" ? "ja-JP" : "en-US")}`
              : ""}
          </div>
          {body ? <pre className="commit-body">{body}</pre> : null}
        </div>
      }
    />
  );
}
