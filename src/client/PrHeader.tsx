"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPull } from "./api";
import { ApprovalBar } from "./ApprovalBar";
import { Octicon, type IconName } from "./icons";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { MessageKey } from "./i18n/messages";
import type { PullRequestSummary } from "../shared/types";

function shortArn(arn?: string): string {
  return arn?.split("/").pop() ?? "unknown";
}

function shortRef(ref?: string): string {
  return ref?.replace(/^refs\/heads\//, "") ?? "?";
}

function prState(pr?: PullRequestSummary): { cls: string; icon: IconName; labelKey: MessageKey } {
  if (!pr || pr.pullRequestStatus === "OPEN") {
    return { cls: "state-pill-open", icon: "git-pull-request", labelKey: "pulls.status.open" };
  }
  if (pr.isMerged) {
    return { cls: "state-pill-merged", icon: "git-merge", labelKey: "pulls.status.merged" };
  }
  return {
    cls: "state-pill-closed",
    icon: "git-pull-request-closed",
    labelKey: "pulls.status.closed",
  };
}

export function PrHeader({ repo, prId }: { repo: string; prId: string }) {
  const { t } = useT();
  const { data, error } = useQuery({
    queryKey: ["pull", repo, prId],
    queryFn: () => fetchPull(repo, prId),
  });
  const pr = data?.pullRequest;
  const mergeSuffix = t("pr.mergeSuffix");
  const state = prState(pr);

  return (
    <div className="pr-header">
      <h1 className="pr-title">
        {pr?.title ?? "…"} <span className="pr-number">#{prId}</span>
      </h1>
      {error ? <p className="error-text">{apiErrorMessage(error, t)}</p> : null}
      <div className="pr-meta">
        <span className={`state-pill ${state.cls}`}>
          <Octicon name={state.icon} />
          {pr ? t(state.labelKey) : "…"}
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
