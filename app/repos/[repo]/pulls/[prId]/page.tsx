"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DiffModeEnum } from "@git-diff-view/react";
import { fetchDifferences, fetchComments } from "@/src/client/api";
import { PrHeader } from "@/src/client/PrHeader";
import { DiffFileCard, fileAnchorId } from "@/src/client/DiffFileCard";
import { ConversationSection } from "@/src/client/ConversationSection";
import { useSystemTheme } from "@/src/client/useSystemTheme";

export default function PrDetailPage({
  params,
}: {
  params: Promise<{ repo: string; prId: string }>;
}) {
  const { repo, prId } = use(params);
  const theme = useSystemTheme();
  const { data, isPending, error } = useQuery({
    queryKey: ["diffs", repo, prId],
    queryFn: () => fetchDifferences(repo, prId),
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });
  const [mode, setMode] = useState<DiffModeEnum>(DiffModeEnum.Unified);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  if (isPending) return <main className="container">変更ファイルを読み込み中…</main>;
  if (error) {
    return (
      <main className="container">
        <div className="banner-error">エラー: {(error as Error).message}</div>
      </main>
    );
  }

  const threads = commentsQ.data?.threads ?? [];
  const allCollapsed = data.files.length > 0 && data.files.every((f) => collapsed[f.path]);

  return (
    <main className="container">
      <p>
        <Link href={`/repos/${encodeURIComponent(repo)}/pulls`}>← Pull Requests</Link>
      </p>
      <PrHeader repo={repo} prId={prId} />
      {commentsQ.error ? (
        <div className="banner-error">
          コメントの取得に失敗しました: {(commentsQ.error as Error).message}
        </div>
      ) : null}
      <div className="pr-layout">
        <nav className="file-tree">
          <strong>変更ファイル ({data.files.length})</strong>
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
            <button
              type="button"
              className={mode === DiffModeEnum.Unified ? "gh-btn active" : "gh-btn"}
              onClick={() => setMode(DiffModeEnum.Unified)}
            >
              Unified
            </button>
            <button
              type="button"
              className={mode === DiffModeEnum.Split ? "gh-btn active" : "gh-btn"}
              onClick={() => setMode(DiffModeEnum.Split)}
            >
              Split
            </button>
            <button
              type="button"
              className="gh-btn"
              onClick={() =>
                setCollapsed(Object.fromEntries(data.files.map((f) => [f.path, !allCollapsed])))
              }
            >
              {allCollapsed ? "すべて展開" : "すべて折りたたむ"}
            </button>
          </div>
          {data.files.length === 0 ? (
            <p className="diff-card-note">変更ファイルはありません。</p>
          ) : (
            data.files.map((f) => (
              <DiffFileCard
                key={f.path}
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
              />
            ))
          )}
          <ConversationSection
            repo={repo}
            prId={prId}
            threads={threads}
            beforeCommit={data.beforeCommit}
            afterCommit={data.afterCommit}
          />
        </div>
      </div>
    </main>
  );
}
