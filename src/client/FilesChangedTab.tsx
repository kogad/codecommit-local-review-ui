"use client";

import type { Dispatch, SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments } from "./api";
import { DiffPanel } from "./DiffPanel";
import type { DiffMode } from "./GitHubDiff";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { UiTheme } from "./useSystemTheme";

// Files changed タブ: PR 全体差分（merge-base×source、コメント可）。
// 差分クエリの loading/error はこのタブ内で完結させる（他タブを巻き込まない）。
export function FilesChangedTab({
  repo,
  prId,
  theme,
  mode,
  setMode,
  collapsed,
  setCollapsed,
}: {
  repo: string;
  prId: string;
  theme: UiTheme;
  mode: DiffMode;
  setMode: (mode: DiffMode) => void;
  collapsed: Record<string, boolean>;
  setCollapsed: Dispatch<SetStateAction<Record<string, boolean>>>;
}) {
  const { t } = useT();
  const diffQ = useQuery({
    queryKey: ["diffs", repo, prId, "all"],
    queryFn: () => fetchDifferences(repo, prId),
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });

  if (diffQ.isPending) return <p className="diff-card-note">{t("pr.filesLoading")}</p>;
  if (diffQ.error) {
    return (
      <div className="banner-error">
        {t("common.errorWith", { msg: apiErrorMessage(diffQ.error, t) })}
      </div>
    );
  }

  return (
    <DiffPanel
      repo={repo}
      prId={prId}
      files={diffQ.data.files}
      beforeCommit={diffQ.data.beforeCommit}
      afterCommit={diffQ.data.afterCommit}
      commentBeforeCommit={diffQ.data.commentBeforeCommit}
      threads={commentsQ.data?.threads ?? []}
      commentable={true}
      theme={theme}
      mode={mode}
      setMode={setMode}
      collapsed={collapsed}
      setCollapsed={setCollapsed}
      keyPrefix="all"
    />
  );
}
