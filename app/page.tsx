"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchRepos } from "@/src/client/api";

export default function HomePage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["repos"], queryFn: fetchRepos });

  if (isLoading) return <main>読み込み中…</main>;
  if (error) return <main>エラー: {(error as Error).message}</main>;

  return (
    <main>
      <h1>リポジトリ</h1>
      {data!.repositories.length === 0 ? (
        <p>リポジトリはありません。</p>
      ) : (
        <ul>
          {data!.repositories.map((r) => (
            <li key={r.repositoryName}>
              <Link href={`/repos/${encodeURIComponent(r.repositoryName)}/pulls`}>
                {r.repositoryName}
              </Link>
              {r.defaultBranch ? ` (${r.defaultBranch})` : ""}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
