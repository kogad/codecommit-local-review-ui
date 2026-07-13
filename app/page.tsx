"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchRepos } from "@/src/client/api";

export default function HomePage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["repos"], queryFn: fetchRepos });

  if (isLoading) return <main className="container">読み込み中…</main>;
  if (error) {
    return (
      <main className="container">
        <div className="banner-error">エラー: {(error as Error).message}</div>
      </main>
    );
  }

  return (
    <main className="container">
      <h1>リポジトリ</h1>
      {data!.repositories.length === 0 ? (
        <p>リポジトリはありません。</p>
      ) : (
        <div className="gh-list">
          {data!.repositories.map((r) => (
            <div className="gh-list-row" key={r.repositoryName}>
              <div className="title">
                <Link href={`/repos/${encodeURIComponent(r.repositoryName)}/pulls`}>
                  {r.repositoryName}
                </Link>{" "}
                {r.defaultBranch ? <span className="branch-label">{r.defaultBranch}</span> : null}
              </div>
              {r.description ? <div className="meta">{r.description}</div> : null}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
