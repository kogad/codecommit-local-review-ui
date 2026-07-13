"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPulls } from "@/src/client/api";

export default function PullsPage({ params }: { params: Promise<{ repo: string }> }) {
  const { repo } = use(params);
  const { data, isLoading, error } = useQuery({
    queryKey: ["pulls", repo],
    queryFn: () => fetchPulls(repo),
  });

  if (isLoading) return <main>読み込み中…</main>;
  if (error) return <main>エラー: {(error as Error).message}</main>;

  return (
    <main>
      <p>
        <Link href="/">← リポジトリ一覧</Link>
      </p>
      <h1>{repo} の OPEN な PR</h1>
      {data!.pullRequests.length === 0 ? (
        <p>OPEN な PR はありません。</p>
      ) : (
        <ul>
          {data!.pullRequests.map((pr) => (
            <li key={pr.pullRequestId}>
              <Link
                href={`/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(
                  pr.pullRequestId,
                )}`}
              >
                #{pr.pullRequestId} {pr.title}
              </Link>
              {pr.destinationReference ? ` → ${pr.destinationReference}` : ""}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
