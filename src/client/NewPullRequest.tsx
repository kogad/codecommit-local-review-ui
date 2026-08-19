"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WorkerPoolContextProvider } from "@pierre/diffs/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createPullRequest, fetchBranchComparison, fetchRepository } from "./api";
import { DiffPanel } from "./DiffPanel";
import type { DiffMode } from "./GitHubDiff";
import { Octicon } from "./icons";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import { useSystemTheme } from "./useSystemTheme";

function pierreWorkerFactory(): Worker {
  return new Worker(new URL("@pierre/diffs/worker/worker.js", import.meta.url), {
    type: "module",
  });
}

function ComparePreview({ repo, before, after }: { repo: string; before: string; after: string }) {
  const { t } = useT();
  const theme = useSystemTheme();
  const [mode, setMode] = useState<DiffMode>("unified");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const diffQ = useQuery({
    queryKey: ["compare", repo, before, after],
    queryFn: () => fetchBranchComparison(repo, before, after),
  });

  if (diffQ.isPending) return <div className="loading-block">{t("common.loading")}</div>;
  if (diffQ.error) {
    return (
      <div className="banner-error">
        {t("common.errorWith", { msg: apiErrorMessage(diffQ.error, t) })}
      </div>
    );
  }
  if (diffQ.data.files.length === 0) {
    return <div className="empty-state compact">{t("newPr.noChanges")}</div>;
  }

  return (
    <WorkerPoolContextProvider
      poolOptions={{ workerFactory: pierreWorkerFactory }}
      highlighterOptions={{}}
    >
      <DiffPanel
        repo={repo}
        prId="new"
        files={diffQ.data.files}
        beforeCommit={diffQ.data.beforeCommit}
        afterCommit={diffQ.data.afterCommit}
        threads={[]}
        commentable={false}
        theme={theme}
        mode={mode}
        setMode={setMode}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        keyPrefix={`${before}:${after}`}
      />
    </WorkerPoolContextProvider>
  );
}

export function NewPullRequest({ repo }: { repo: string }) {
  const router = useRouter();
  const { t } = useT();
  const repositoryQ = useQuery({
    queryKey: ["repository", repo],
    queryFn: () => fetchRepository(repo),
  });
  const [selectedBase, setSelectedBase] = useState("");
  const [selectedCompare, setSelectedCompare] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const branches = repositoryQ.data?.branches ?? [];
  const base = selectedBase || repositoryQ.data?.repository.defaultBranch || branches[0] || "";
  const compare = selectedCompare || branches.find((branch) => branch !== base) || "";
  const canCompare = Boolean(base && compare && base !== compare);
  const mutation = useMutation({
    mutationFn: () =>
      createPullRequest(repo, {
        title: title.trim(),
        description: description.trim() || undefined,
        sourceReference: compare,
        destinationReference: base,
      }),
    onSuccess: ({ pullRequest }) => {
      router.push(
        `/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(pullRequest.pullRequestId)}`,
      );
    },
  });

  return (
    <main className="container new-pr-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{repo}</p>
          <h1>{t("newPr.title")}</h1>
          <p>{t("newPr.subtitle")}</p>
        </div>
      </div>

      {repositoryQ.isPending ? <div className="loading-block">{t("common.loading")}</div> : null}
      {repositoryQ.error ? (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(repositoryQ.error, t) })}
        </div>
      ) : null}
      {repositoryQ.isSuccess && branches.length < 2 ? (
        <div className="banner-note">{t("newPr.needBranches")}</div>
      ) : null}

      {branches.length >= 2 ? (
        <>
          <div className="compare-bar">
            <Octicon name="git-pull-request" size={18} />
            <label>
              <span>{t("newPr.base")}:</span>
              <select value={base} onChange={(event) => setSelectedBase(event.target.value)}>
                {branches.map((branch) => (
                  <option value={branch} key={branch}>
                    {branch}
                  </option>
                ))}
              </select>
            </label>
            <span className="compare-arrow">←</span>
            <label>
              <span>{t("newPr.compare")}:</span>
              <select value={compare} onChange={(event) => setSelectedCompare(event.target.value)}>
                {branches.map((branch) => (
                  <option value={branch} key={branch}>
                    {branch}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!canCompare ? <div className="banner-note">{t("newPr.sameBranch")}</div> : null}

          <form
            className="new-pr-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (title.trim() && canCompare) mutation.mutate();
            }}
          >
            <div className="form-field">
              <label htmlFor="pr-title">{t("newPr.titleLabel")}</label>
              <input
                id="pr-title"
                value={title}
                required
                placeholder={t("newPr.titlePlaceholder")}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="pr-description">{t("newPr.description")}</label>
              <textarea
                id="pr-description"
                rows={8}
                value={description}
                placeholder={t("newPr.descriptionPlaceholder")}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            {mutation.error ? (
              <div className="banner-error">
                {t("common.errorWith", { msg: apiErrorMessage(mutation.error, t) })}
              </div>
            ) : null}
            <div className="form-actions">
              <Link href={`/repos/${encodeURIComponent(repo)}/pulls`} className="gh-btn">
                {t("common.cancel")}
              </Link>
              <button
                type="submit"
                className="gh-btn gh-btn-primary"
                disabled={!title.trim() || !canCompare || mutation.isPending}
              >
                {mutation.isPending ? t("newPr.creating") : t("newPr.create")}
              </button>
            </div>
          </form>

          {canCompare ? (
            <section className="compare-preview">
              <h2>{t("newPr.changes")}</h2>
              <ComparePreview repo={repo} before={base} after={compare} />
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
