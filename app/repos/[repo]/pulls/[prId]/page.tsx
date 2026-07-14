"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DiffModeEnum } from "@git-diff-view/react";
import {
  fetchDifferences,
  fetchComments,
  fetchPrCommits,
  fetchDiffBetween,
} from "@/src/client/api";
import { PrHeader } from "@/src/client/PrHeader";
import { DiffFileCard, fileAnchorId } from "@/src/client/DiffFileCard";
import { ConversationSection } from "@/src/client/ConversationSection";
import { MergeBar } from "@/src/client/MergeBar";
import { useSystemTheme } from "@/src/client/useSystemTheme";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";

function firstLine(message: string): string {
  return message.split("\n")[0];
}

export default function PrDetailPage({
  params,
}: {
  params: Promise<{ repo: string; prId: string }>;
}) {
  const { repo, prId } = use(params);
  const { t, locale } = useT();
  const theme = useSystemTheme();
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);
  const [mode, setMode] = useState<DiffModeEnum>(DiffModeEnum.Unified);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const commitsQ = useQuery({
    queryKey: ["pr-commits", repo, prId],
    queryFn: () => fetchPrCommits(repo, prId),
  });
  const commit = commitsQ.data?.commits.find((c) => c.commitId === selectedCommit) ?? null;

  // 全体差分（PR の destination×source。コメント可）か、単一コミット（parent×commit。閲覧のみ）か
  const { data, isPending, error } = useQuery({
    queryKey: ["diffs", repo, prId, selectedCommit ?? "all"],
    queryFn: () =>
      commit
        ? fetchDiffBetween(repo, commit.parentId, commit.commitId)
        : fetchDifferences(repo, prId),
    enabled: selectedCommit === null || commit !== null,
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });
  // 会話（PR全体コメント）の投稿は、表示中のコミットに関わらず常に PR 本来の
  // destination×source 対で行う（キーが "all" と同一なので全体表示時は重複フェッチしない）。
  const allDiffQ = useQuery({
    queryKey: ["diffs", repo, prId, "all"],
    queryFn: () => fetchDifferences(repo, prId),
  });

  if (isPending) return <main className="container">{t("pr.filesLoading")}</main>;
  if (error) {
    return (
      <main className="container">
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(error, t) })}
        </div>
      </main>
    );
  }

  const commentable = selectedCommit === null;
  const threads = commentable ? (commentsQ.data?.threads ?? []) : [];
  const allCollapsed = data.files.length > 0 && data.files.every((f) => collapsed[f.path]);

  // コミット単位表示中の前後移動。コミット同士だけを行き来し、全体差分には入らない
  // （commits は新しい順。index 0 = 最新）。
  const commits = commitsQ.data?.commits ?? [];
  const index = selectedCommit ? commits.findIndex((c) => c.commitId === selectedCommit) : -1;
  const canGoOlder = index >= 0 && index < commits.length - 1;
  const canGoNewer = index > 0;
  const goOlder = () => {
    if (canGoOlder) setSelectedCommit(commits[index + 1].commitId);
  };
  const goNewer = () => {
    if (canGoNewer) setSelectedCommit(commits[index - 1].commitId);
  };
  const enterCommitMode = () => setSelectedCommit(selectedCommit ?? commits[0]?.commitId ?? null);

  return (
    <main className="container">
      <p>
        <Link href={`/repos/${encodeURIComponent(repo)}/pulls`}>{t("pr.back")}</Link>
      </p>
      <PrHeader repo={repo} prId={prId} />
      {commentsQ.error ? (
        <div className="banner-error">
          {t("pr.commentsError", { msg: apiErrorMessage(commentsQ.error, t) })}
        </div>
      ) : null}
      <div className="pr-layout">
        <nav className="file-tree">
          <strong>{t("pr.changedFiles", { n: data.files.length })}</strong>
          <ul>
            {data.files.map((f) => (
              <li key={f.path}>
                <span className={`change-badge ${f.changeType}`}>{f.changeType}</span>
                <a href={`#${fileAnchorId(f.path)}`}>{f.path}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="diff-column">
          <div className="diff-toolbar">
            <span className="view-switch">
              <button
                type="button"
                className={commentable ? "gh-btn active" : "gh-btn"}
                onClick={() => setSelectedCommit(null)}
              >
                {t("diff.overall")}
              </button>
              <button
                type="button"
                className={!commentable ? "gh-btn active" : "gh-btn"}
                onClick={enterCommitMode}
                disabled={commits.length === 0}
              >
                {t("diff.byCommit")}
              </button>
            </span>
            {commentable ? (
              <span className="pr-meta">{t("diff.commitsCount", { n: commits.length })}</span>
            ) : (
              <span className="commit-nav">
                <button
                  type="button"
                  className="gh-btn"
                  onClick={goOlder}
                  disabled={!canGoOlder}
                  title={t("diff.older")}
                >
                  ←
                </button>
                <select
                  value={selectedCommit ?? ""}
                  onChange={(e) => setSelectedCommit(e.target.value || commits[0]?.commitId)}
                >
                  {commits.map((c) => (
                    <option key={c.commitId} value={c.commitId}>
                      {c.commitId.slice(0, 7)} {firstLine(c.message)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="gh-btn"
                  onClick={goNewer}
                  disabled={!canGoNewer}
                  title={t("diff.newer")}
                >
                  →
                </button>
                <span className="pr-meta">
                  {commits.length - index} / {commits.length}
                </span>
              </span>
            )}
            <button
              type="button"
              className={mode === DiffModeEnum.Unified ? "gh-btn active" : "gh-btn"}
              onClick={() => setMode(DiffModeEnum.Unified)}
            >
              {t("diff.unified")}
            </button>
            <button
              type="button"
              className={mode === DiffModeEnum.Split ? "gh-btn active" : "gh-btn"}
              onClick={() => setMode(DiffModeEnum.Split)}
            >
              {t("diff.split")}
            </button>
            <button
              type="button"
              className="gh-btn"
              onClick={() =>
                setCollapsed(Object.fromEntries(data.files.map((f) => [f.path, !allCollapsed])))
              }
            >
              {allCollapsed ? t("diff.expandAll") : t("diff.collapseAll")}
            </button>
            {!commentable ? <span className="pr-meta">{t("diff.commitReadonly")}</span> : null}
          </div>
          {commit ? (
            <div className="commit-info">
              <div className="commit-msg">{firstLine(commit.message)}</div>
              <div className="meta">
                <code>{commit.commitId.slice(0, 7)}</code>
                {commit.authorName ? ` · ${commit.authorName}` : ""}
                {commit.date
                  ? ` · ${new Date(commit.date).toLocaleString(locale === "ja" ? "ja-JP" : "en-US")}`
                  : ""}
              </div>
              {commit.message.includes("\n") &&
              commit.message.split("\n").slice(1).join("\n").trim() ? (
                <pre className="commit-body">
                  {commit.message.split("\n").slice(1).join("\n").trim()}
                </pre>
              ) : null}
            </div>
          ) : null}
          {data.files.length === 0 ? (
            <p className="diff-card-note">{t("pr.noChangedFiles")}</p>
          ) : (
            data.files.map((f) => (
              <DiffFileCard
                key={`${selectedCommit ?? "all"}:${f.path}`}
                repo={repo}
                prId={prId}
                file={f}
                beforeCommit={data.beforeCommit}
                afterCommit={data.afterCommit}
                threads={threads}
                mode={mode}
                theme={theme}
                collapsed={!!collapsed[f.path]}
                onToggle={() => setCollapsed((s) => ({ ...s, [f.path]: !s[f.path] }))}
                commentable={commentable}
              />
            ))
          )}
          {allDiffQ.data ? (
            <ConversationSection
              repo={repo}
              prId={prId}
              threads={commentsQ.data?.threads ?? []}
              renderedFilePaths={allDiffQ.data.files.map((f) => f.path)}
              beforeCommit={allDiffQ.data.beforeCommit}
              afterCommit={allDiffQ.data.afterCommit}
            />
          ) : null}
          <MergeBar repo={repo} prId={prId} />
        </div>
      </div>
    </main>
  );
}
