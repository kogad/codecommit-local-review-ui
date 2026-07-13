"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchDifferences, fetchComments } from "@/src/client/api";
import { FileDiffPanel } from "@/src/client/FileDiffPanel";
import { CommentsPanel } from "@/src/client/CommentsPanel";
import { ApprovalBar } from "@/src/client/ApprovalBar";

export default function PrDetailPage({
  params,
}: {
  params: Promise<{ repo: string; prId: string }>;
}) {
  const { repo, prId } = use(params);
  const { data, isPending, error } = useQuery({
    queryKey: ["diffs", repo, prId],
    queryFn: () => fetchDifferences(repo, prId),
  });
  const commentsQ = useQuery({
    queryKey: ["comments", repo, prId],
    queryFn: () => fetchComments(repo, prId),
  });
  const [selected, setSelected] = useState<string | null>(null);

  if (isPending) return <main>変更ファイルを読み込み中…</main>;
  if (error) return <main>エラー: {(error as Error).message}</main>;

  const current = data.files.find((f) => f.path === selected) ?? null;

  return (
    <div>
      <p>
        <Link href={`/repos/${encodeURIComponent(repo)}/pulls`}>← PR一覧</Link>
      </p>
      <ApprovalBar repo={repo} prId={prId} />
      <main style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
        <nav style={{ minWidth: "18rem" }}>
          <h2>変更ファイル ({data.files.length})</h2>
          {data.files.length === 0 ? (
            <p>変更ファイルはありません。</p>
          ) : (
            <ul>
              {data.files.map((f) => (
                <li key={f.path}>
                  <button type="button" onClick={() => setSelected(f.path)}>
                    [{f.changeType}] {f.path}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <section style={{ flex: 1 }}>
          {current ? (
            <FileDiffPanel
              repo={repo}
              prId={prId}
              file={current}
              beforeCommit={data.beforeCommit}
              afterCommit={data.afterCommit}
              threads={commentsQ.data?.threads ?? []}
            />
          ) : (
            <p>ファイルを選択してください。</p>
          )}
        </section>
        {commentsQ.data ? (
          <CommentsPanel
            repo={repo}
            prId={prId}
            threads={commentsQ.data.threads}
            beforeCommit={data.beforeCommit}
            afterCommit={data.afterCommit}
          />
        ) : null}
      </main>
    </div>
  );
}
