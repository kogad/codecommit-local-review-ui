"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchRepos } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";
import { fuzzySearch, highlightSegments } from "@/src/client/fuzzySearch";
import { Octicon } from "@/src/client/icons";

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
    <main className="container dashboard-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">AWS CODECOMMIT</p>
          <h1>{t("repos.title")}</h1>
          <p>{t("repos.subtitle")}</p>
        </div>
        <span className="repo-total">{t("repos.count", { n: repositories.length })}</span>
      </div>
      {repositories.length === 0 ? (
        <div className="empty-state">
          <Octicon name="repo" size={32} />
          <strong>{t("repos.empty")}</strong>
        </div>
      ) : (
        <>
          <div className="list-toolbar">
            <input
              type="search"
              className="repo-search"
              aria-label={t("repos.searchPlaceholder")}
              placeholder={t("repos.searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {results.length === 0 ? (
            <div className="empty-state">{t("repos.noMatches")}</div>
          ) : (
            <div className="gh-list repo-list">
              {results.map(({ item: r, indices }) => (
                <div className="gh-list-row" key={r.repositoryName}>
                  <span className="repo-list-icon">
                    <Octicon name="repo" size={18} />
                  </span>
                  <div className="repo-list-main">
                    <div className="title">
                      <Link href={`/repos/${encodeURIComponent(r.repositoryName)}`}>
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
                      <span className="visibility-pill">{t("repo.private")}</span>
                    </div>
                    <div className="meta">{t("repos.openHint")}</div>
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
