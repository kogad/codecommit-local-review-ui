"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPull } from "./api";
import { ApprovalBar } from "./ApprovalBar";

function shortArn(arn?: string): string {
  return arn?.split("/").pop() ?? "unknown";
}

function shortRef(ref?: string): string {
  return ref?.replace(/^refs\/heads\//, "") ?? "?";
}

export function PrHeader({ repo, prId }: { repo: string; prId: string }) {
  const { data, error } = useQuery({
    queryKey: ["pull", repo, prId],
    queryFn: () => fetchPull(repo, prId),
  });
  const pr = data?.pullRequest;

  return (
    <div className="pr-header">
      <h1 className="pr-title">
        {pr?.title ?? "…"} <span className="pr-number">#{prId}</span>
      </h1>
      {error ? <p className="error-text">{(error as Error).message}</p> : null}
      <div className="pr-meta">
        <span className={pr?.pullRequestStatus === "OPEN" ? "gh-badge gh-badge-open" : "gh-badge"}>
          {pr?.pullRequestStatus ?? "…"}
        </span>
        <span>{shortArn(pr?.authorArn)} が</span>
        <span className="branch-label">{shortRef(pr?.sourceReference)}</span>
        <span>→</span>
        <span className="branch-label">{shortRef(pr?.destinationReference)}</span>
        <span>へのマージを希望しています</span>
      </div>
      <ApprovalBar repo={repo} prId={prId} />
    </div>
  );
}
