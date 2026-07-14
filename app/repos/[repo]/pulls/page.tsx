"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPulls } from "@/src/client/api";
import { useT } from "@/src/client/i18n/useT";
import { apiErrorMessage } from "@/src/client/i18n/errors";

function shortArn(arn?: string): string {
  return arn?.split("/").pop() ?? "unknown";
}

function shortRef(ref?: string): string {
  return ref?.replace(/^refs\/heads\//, "") ?? "?";
}

export default function PullsPage({ params }: { params: Promise<{ repo: string }> }) {
  const { repo } = use(params);
  const { t } = useT();
  const { data, isLoading, error } = useQuery({
    queryKey: ["pulls", repo],
    queryFn: () => fetchPulls(repo),
  });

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
      <p>
        <Link href="/">{t("pulls.back")}</Link>
      </p>
      <h1>{t("pulls.title", { repo })}</h1>
      {data!.pullRequests.length === 0 ? (
        <p>{t("pulls.empty")}</p>
      ) : (
        <div className="gh-list">
          {data!.pullRequests.map((pr) => (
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
                <span className="gh-badge gh-badge-open">{pr.pullRequestStatus ?? "OPEN"}</span>{" "}
                {shortArn(pr.authorArn)} ·{" "}
                <span className="branch-label">{shortRef(pr.sourceReference)}</span> →{" "}
                <span className="branch-label">{shortRef(pr.destinationReference)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
