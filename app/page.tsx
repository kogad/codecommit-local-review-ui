"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchRepos } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";
import { fuzzySearch, highlightSegments } from "@/src/client/fuzzySearch";

export default function HomePage() {
  const { t } = useT();
  const { data, isLoading, error } = useQuery({ queryKey: ["repos"], queryFn: fetchRepos });
  const [query, setQuery] = useState("");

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

  const repositories = data!.repositories;
  const results = fuzzySearch(repositories, query, (r) => r.repositoryName);

  return (
    <main className="container">
      <h1>{t("repos.title")}</h1>
      {repositories.length === 0 ? (
        <p>{t("repos.empty")}</p>
      ) : (
        <>
          <input
            type="text"
            className="repo-search"
            placeholder={t("repos.searchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {results.length === 0 ? (
            <p>{t("repos.noMatches")}</p>
          ) : (
            <div className="gh-list">
              {results.map(({ item: r, indices }) => (
                <div className="gh-list-row" key={r.repositoryName}>
                  <div className="title">
                    <Link href={`/repos/${encodeURIComponent(r.repositoryName)}/pulls`}>
                      {highlightSegments(r.repositoryName, indices).map((seg, i) =>
                        seg.matched ? (
                          <mark key={i} className="fuzzy-highlight">
                            {seg.text}
                          </mark>
                        ) : (
                          <span key={i}>{seg.text}</span>
                        ),
                      )}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
