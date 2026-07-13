"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPulls } from "@/src/client/api";

export default function PullsPage({ params }: { params: Promise<{ repo: string }> }) {
  const { repo } = use(params);
  const decoded = decodeURIComponent(repo);
  const { data, isLoading, error } = useQuery({
    queryKey: ["pulls", decoded],
    queryFn: () => fetchPulls(decoded),
  });

  if (isLoading) return <main>読み込み中…</main>;
  if (error) return <main>エラー: {(error as Error).message}</main>;

  return (
    <main>
      <p>
        <Link href="/">← リポジトリ一覧</Link>
      </p>
      <h1>{decoded} の OPEN な PR</h1>
      {data!.pullRequests.length === 0 ? (
        <p>OPEN な PR はありません。</p>
      ) : (
        <ul>
          {data!.pullRequests.map((pr) => (
            <li key={pr.pullRequestId}>
              #{pr.pullRequestId} {pr.title}
              {pr.destinationReference ? ` → ${pr.destinationReference}` : ""}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
