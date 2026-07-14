"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchRepos } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";

export default function HomePage() {
  const { t } = useT();
  const { data, isLoading, error } = useQuery({ queryKey: ["repos"], queryFn: fetchRepos });

  if (isLoading) return <main className="container">{t("common.loading")}</main>;
  if (error) {
    return (
      <main className="container">
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(error, t) })}
        </div>
      </main>
    );
  }

  return (
    <main className="container">
      <h1>{t("repos.title")}</h1>
      {data!.repositories.length === 0 ? (
        <p>{t("repos.empty")}</p>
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
