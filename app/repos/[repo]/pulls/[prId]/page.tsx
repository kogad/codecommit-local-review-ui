"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { WorkerPoolContextProvider } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments, fetchPrCommits } from "@/src/client/api";
import { PrHeader } from "@/src/client/PrHeader";
import { PrTabBar } from "@/src/client/PrTabBar";
import { ConversationTab } from "@/src/client/ConversationTab";
import { CommitsTab } from "@/src/client/CommitsTab";
import { FilesChangedTab } from "@/src/client/FilesChangedTab";
import { parseTab, type Tab } from "@/src/client/prTabs";
import { useSystemTheme } from "@/src/client/useSystemTheme";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";
import type { DiffMode } from "@/src/client/GitHubDiff";

function pierreWorkerFactory(): Worker {
  return new Worker(new URL("@pierre/diffs/worker/worker.js", import.meta.url), {
    type: "module",
  });
}

export default function PrDetailPage({
  params,
}: {
  params: Promise<{ repo: string; prId: string }>;
}) {
  const { repo, prId } = use(params);
  const { t } = useT();
  const theme = useSystemTheme();
  const searchParams = useSearchParams();
  const tab = parseTab(searchParams.get("tab"));
  const selectedCommit = searchParams.get("commit");
  // mode / collapsed は page-level に保持し、タブ切替（Page が unmount しない限り）で維持する。
  const [mode, setMode] = useState<DiffMode>("unified");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // タブバーのカウント用（各タブと同じクエリキーを共有し重複フェッチしない）。
  const commitsQ = useQuery({
    queryKey: ["pr-commits", repo, prId],
    queryFn: () => fetchPrCommits(repo, prId),
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });
  const overallQ = useQuery({
    queryKey: ["diffs", repo, prId, "all"],
    queryFn: () => fetchDifferences(repo, prId),
  });

  // Conversation タブは全スレッド（PR全体 + コードへのレビュー）を集約表示するので総数。
  const counts: Record<Tab, number | undefined> = {
    conversation: commentsQ.data?.threads.length,
    commits: commitsQ.data?.commits.length,
    files: overallQ.data?.files.length,
  };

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
      <PrTabBar activeTab={tab} counts={counts} />
      <WorkerPoolContextProvider
        poolOptions={{ workerFactory: pierreWorkerFactory }}
        highlighterOptions={{}}
      >
        {tab === "conversation" ? <ConversationTab repo={repo} prId={prId} /> : null}
        {tab === "commits" ? (
          <CommitsTab
            repo={repo}
            prId={prId}
            selectedCommit={selectedCommit}
            theme={theme}
            mode={mode}
            setMode={setMode}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
          />
        ) : null}
        {tab === "files" ? (
          <FilesChangedTab
            repo={repo}
            prId={prId}
            theme={theme}
            mode={mode}
            setMode={setMode}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
          />
        ) : null}
      </WorkerPoolContextProvider>
    </main>
  );
}
