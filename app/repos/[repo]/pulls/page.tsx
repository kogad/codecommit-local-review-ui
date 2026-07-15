"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPulls } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";
import type { PullRequestSummary } from "@/src/shared/types";
import type { TFunc } from "@/src/client/i18n/messages";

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
  const { t } = useT();
  const [status, setStatus] = useState<StatusFilter>("OPEN");
  const { data, isLoading, error } = useQuery({
    queryKey: ["pulls", repo, status],
    queryFn: () => fetchPulls(repo, status),
  });

  return (
    <main className="container">
      <p>
        <Link href="/">{t("pulls.back")}</Link>
      </p>
      <h1>{t("pulls.title", { repo })}</h1>
      <div className="view-switch pulls-filter">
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
      {isLoading ? (
        <p>{t("common.loading")}</p>
      ) : error ? (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(error, t) })}
        </div>
      ) : data!.pullRequests.length === 0 ? (
        <p>{t("pulls.empty")}</p>
      ) : (
        <div className="gh-list">
          {data!.pullRequests.map((pr) => {
            const badge = statusBadge(pr, t);
            return (
              <div className="gh-list-row" key={pr.pullRequestId}>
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
                  {shortArn(pr.authorArn)} ·{" "}
                  <span className="branch-label">{shortRef(pr.sourceReference)}</span> →{" "}
                  <span className="branch-label">{shortRef(pr.destinationReference)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
