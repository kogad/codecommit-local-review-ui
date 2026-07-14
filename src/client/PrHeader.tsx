"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPull } from "./api";
import { ApprovalBar } from "./ApprovalBar";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";

function shortArn(arn?: string): string {
  return arn?.split("/").pop() ?? "unknown";
}

function shortRef(ref?: string): string {
  return ref?.replace(/^refs\/heads\//, "") ?? "?";
}

export function PrHeader({ repo, prId }: { repo: string; prId: string }) {
  const { t } = useT();
  const { data, error } = useQuery({
    queryKey: ["pull", repo, prId],
    queryFn: () => fetchPull(repo, prId),
  });
  const pr = data?.pullRequest;
  const mergeSuffix = t("pr.mergeSuffix");

  return (
    <div className="pr-header">
      <h1 className="pr-title">
        {pr?.title ?? "…"} <span className="pr-number">#{prId}</span>
      </h1>
      {error ? <p className="error-text">{apiErrorMessage(error, t)}</p> : null}
      <div className="pr-meta">
        <span className={pr?.pullRequestStatus === "OPEN" ? "gh-badge gh-badge-open" : "gh-badge"}>
          {pr?.pullRequestStatus ?? "…"}
        </span>
        <span>{t("pr.mergePrefix", { author: shortArn(pr?.authorArn) })}</span>
        <span className="branch-label">{shortRef(pr?.sourceReference)}</span>
        <span>→</span>
        <span className="branch-label">{shortRef(pr?.destinationReference)}</span>
        {mergeSuffix ? <span>{mergeSuffix}</span> : null}
      </div>
      <ApprovalBar repo={repo} prId={prId} />
    </div>
  );
}
