"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPulls } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";
import type { PullRequestSummary } from "@/src/shared/types";
import type { TFunc } from "@/src/client/i18n/messages";
import { Octicon } from "@/src/client/icons";

function shortArn(arn?: string): string {
  return arn?.split("/").pop() ?? "unknown";
}

function shortRef(ref?: string): string {
  return ref?.replace(/^refs\/heads\//, "") ?? "?";
}

type StatusFilter = "OPEN" | "CLOSED" | "ALL";

const FILTERS = [
  { key: "OPEN", label: "pulls.filter.open" },
  { key: "CLOSED", label: "pulls.filter.closed" },
  { key: "ALL", label: "pulls.filter.all" },
] as const;

function statusBadge(pr: PullRequestSummary, t: TFunc): { cls: string; label: string } {
  const closed = pr.pullRequestStatus === "CLOSED";
  if (closed && pr.isMerged) return { cls: "gh-badge-merged", label: t("pulls.status.merged") };
  if (closed) return { cls: "gh-badge-closed", label: t("pulls.status.closed") };
  return { cls: "gh-badge-open", label: t("pulls.status.open") };
}

export default function PullsPage({ params }: { params: Promise<{ repo: string }> }) {
  const { repo } = use(params);
  const { t, locale } = useT();
  const [status, setStatus] = useState<StatusFilter>("OPEN");
  const { data, isLoading, error } = useQuery({
    queryKey: ["pulls", repo, status],
    queryFn: () => fetchPulls(repo, status),
  });

  return (
    <main className="container pulls-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{repo}</p>
          <h1>{t("pulls.title", { repo })}</h1>
          <p>{t("pulls.subtitle")}</p>
        </div>
        <Link
          href={`/repos/${encodeURIComponent(repo)}/pulls/new`}
          className="gh-btn gh-btn-primary"
        >
          {t("pulls.new")}
        </Link>
      </div>
      <div className="list-toolbar pulls-toolbar">
        <div className="view-switch pulls-filter" aria-label={t("pulls.title", { repo })}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={status === f.key ? "gh-btn active" : "gh-btn"}
              onClick={() => setStatus(f.key)}
            >
              {t(f.label)}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <p>{t("common.loading")}</p>
      ) : error ? (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(error, t) })}
        </div>
      ) : data!.pullRequests.length === 0 ? (
        <div className="empty-state">
          <Octicon name="git-pull-request" size={32} />
          <strong>{t("pulls.empty")}</strong>
        </div>
      ) : (
        <div className="gh-list pull-list">
          {data!.pullRequests.map((pr) => {
            const badge = statusBadge(pr, t);
            return (
              <div className="gh-list-row" key={pr.pullRequestId}>
                <span className={`pull-list-icon ${badge.cls}`}>
                  <Octicon name={pr.isMerged ? "git-merge" : "git-pull-request"} size={18} />
                </span>
                <div className="pull-list-main">
                  <div className="title">
                    <Link
                      href={`/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(
                        pr.pullRequestId,
                      )}`}
                    >
                      {pr.title}
                    </Link>{" "}
                    <span className="pr-number">#{pr.pullRequestId}</span>
                  </div>
                  <div className="meta">
                    <span className={`gh-badge ${badge.cls}`}>{badge.label}</span>{" "}
                    {shortArn(pr.authorArn)}
                    {pr.creationDate
                      ? ` · ${new Date(pr.creationDate).toLocaleDateString(
                          locale === "ja" ? "ja-JP" : "en-US",
                        )}`
                      : ""}
                    {" · "}
                    <span className="branch-label">{shortRef(pr.sourceReference)}</span> →{" "}
                    <span className="branch-label">{shortRef(pr.destinationReference)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
