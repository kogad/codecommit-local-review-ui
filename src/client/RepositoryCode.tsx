"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { File, WorkerPoolContextProvider } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { fetchRepository, fetchRepositoryFile, fetchRepositoryTree } from "./api";
import { Octicon } from "./icons";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import { useSystemTheme } from "./useSystemTheme";
import type { FileContent, RepositoryDetails, RepositoryTreeEntry } from "../shared/types";

function pierreWorkerFactory(): Worker {
  return new Worker(new URL("@pierre/diffs/worker/worker.js", import.meta.url), {
    type: "module",
  });
}

function codeHref(repo: string, ref: string, location?: { path?: string; file?: string }): string {
  const params = new URLSearchParams({ ref });
  if (location?.path && location.path !== "/") params.set("path", location.path);
  if (location?.file) params.set("file", location.file);
  return `/repos/${encodeURIComponent(repo)}?${params.toString()}`;
}

function parentPath(path: string): string {
  const parts = path.split("/").filter(Boolean);
  parts.pop();
  return parts.length ? `/${parts.join("/")}` : "/";
}

function Breadcrumbs({ repo, ref, path }: { repo: string; ref: string; path: string }) {
  const { t } = useT();
  const parts = path.split("/").filter(Boolean);
  return (
    <nav className="code-breadcrumbs" aria-label={t("repo.path")}>
      <Link href={codeHref(repo, ref)}>{repo}</Link>
      {parts.map((part, index) => {
        const target = `/${parts.slice(0, index + 1).join("/")}`;
        return (
          <span key={target}>
            <span className="breadcrumb-separator">/</span>
            {index === parts.length - 1 ? (
              <strong>{part}</strong>
            ) : (
              <Link href={codeHref(repo, ref, { path: target })}>{part}</Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function ClonePanel({ repository }: { repository: RepositoryDetails }) {
  const { t, locale } = useT();
  const [copied, setCopied] = useState(false);
  const cloneUrl = repository.cloneUrlHttp;
  const modified = repository.lastModifiedDate
    ? new Date(repository.lastModifiedDate).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-US")
    : null;

  return (
    <aside className="repo-about">
      <h2>{t("repo.about")}</h2>
      <p>{repository.description || t("repo.noDescription")}</p>
      {modified ? <p className="muted-text">{t("repo.updated", { date: modified })}</p> : null}
      {cloneUrl ? (
        <div className="clone-panel">
          <label htmlFor="clone-url">{t("repo.clone")}</label>
          <div className="clone-row">
            <input id="clone-url" value={cloneUrl} readOnly />
            <button
              type="button"
              className="gh-btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(cloneUrl);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1400);
                } catch {
                  document.getElementById("clone-url")?.focus();
                }
              }}
            >
              {copied ? t("repo.copied") : t("repo.copy")}
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

function SourceFile({ path, refName, data }: { path: string; refName: string; data: FileContent }) {
  const { t } = useT();
  const theme = useSystemTheme();
  const file = useMemo(
    () =>
      data.kind === "text"
        ? { name: path, contents: data.content, cacheKey: `${refName}:${path}` }
        : null,
    [data, path, refName],
  );

  if (data.kind === "binary") return <div className="empty-state">{t("repo.binary")}</div>;
  if (data.kind === "too-large") return <div className="empty-state">{t("repo.tooLarge")}</div>;
  if (!file) return null;
  return (
    <div className="source-file">
      <WorkerPoolContextProvider
        poolOptions={{ workerFactory: pierreWorkerFactory }}
        highlighterOptions={{}}
      >
        <File
          className="pierre-file"
          file={file}
          options={{ disableFileHeader: true, themeType: theme }}
        />
      </WorkerPoolContextProvider>
    </div>
  );
}

function TreeRow({
  repo,
  refName,
  entry,
}: {
  repo: string;
  refName: string;
  entry: RepositoryTreeEntry;
}) {
  const isFolder = entry.kind === "folder";
  const content = (
    <>
      <span className={isFolder ? "tree-icon folder" : "tree-icon"}>
        <Octicon name={isFolder ? "directory" : "file"} />
      </span>
      <span className="tree-name">{entry.name}</span>
      {entry.objectId ? <code>{entry.objectId.slice(0, 7)}</code> : null}
    </>
  );

  if (entry.kind === "submodule") return <div className="code-tree-row">{content}</div>;
  return (
    <Link
      className="code-tree-row"
      href={
        isFolder
          ? codeHref(repo, refName, { path: entry.path })
          : codeHref(repo, refName, { file: entry.path })
      }
    >
      {content}
    </Link>
  );
}

export function RepositoryCode({ repo }: { repo: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useT();
  const path = searchParams.get("path") || "/";
  const filePath = searchParams.get("file");
  const repositoryQ = useQuery({
    queryKey: ["repository", repo],
    queryFn: () => fetchRepository(repo),
  });
  const refName =
    searchParams.get("ref") ||
    repositoryQ.data?.repository.defaultBranch ||
    repositoryQ.data?.branches[0] ||
    "";
  const treeQ = useQuery({
    queryKey: ["repository-tree", repo, refName, path],
    queryFn: () => fetchRepositoryTree(repo, refName, path),
    enabled: Boolean(refName && !filePath),
  });
  const fileQ = useQuery({
    queryKey: ["repository-file", repo, refName, filePath],
    queryFn: () => fetchRepositoryFile(repo, refName, filePath!),
    enabled: Boolean(refName && filePath),
  });

  if (repositoryQ.isPending) return <main className="container">{t("common.loading")}</main>;
  if (repositoryQ.error) {
    return (
      <main className="container">
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(repositoryQ.error, t) })}
        </div>
      </main>
    );
  }

  const branches = repositoryQ.data.branches;
  const currentPath = filePath || treeQ.data?.path || path;
  const showAbout = !filePath && path === "/";
  const contentError = treeQ.error ?? fileQ.error;

  return (
    <main className="container repo-code-page">
      <div className="repo-code-toolbar">
        <label className="branch-select">
          <Octicon name="git-commit" />
          <span className="sr-only">{t("repo.branch")}</span>
          <select
            value={refName}
            disabled={branches.length === 0}
            onChange={(event) => router.push(codeHref(repo, event.target.value))}
          >
            {branches.map((branch) => (
              <option value={branch} key={branch}>
                {branch}
              </option>
            ))}
          </select>
        </label>
        {refName ? <Breadcrumbs repo={repo} ref={refName} path={currentPath} /> : null}
        <Link
          href={`/repos/${encodeURIComponent(repo)}/pulls/new`}
          className="gh-btn gh-btn-primary"
        >
          {t("pulls.new")}
        </Link>
      </div>

      {branches.length === 0 ? <div className="empty-state">{t("repo.empty")}</div> : null}
      {contentError ? (
        <div className="banner-error">
          {t("common.errorWith", { msg: apiErrorMessage(contentError, t) })}
        </div>
      ) : null}
      <div className={showAbout ? "repo-code-layout" : undefined}>
        <section className="repo-code-main">
          {filePath ? (
            <div className="code-surface">
              <div className="code-surface-head">
                <Link href={codeHref(repo, refName, { path: parentPath(filePath) })}>
                  ← {parentPath(filePath)}
                </Link>
                <code>{refName}</code>
              </div>
              {fileQ.isPending ? <div className="loading-block">{t("common.loading")}</div> : null}
              {fileQ.data ? (
                <SourceFile path={filePath} refName={refName} data={fileQ.data} />
              ) : null}
            </div>
          ) : treeQ.isPending ? (
            <div className="loading-block">{t("common.loading")}</div>
          ) : treeQ.data ? (
            <div className="code-surface">
              <div className="code-surface-head commit-strip">
                <span>
                  <Octicon name="git-commit" />
                  <strong>{refName}</strong>
                </span>
                <code title={treeQ.data.commitId}>{treeQ.data.commitId.slice(0, 7)}</code>
                <span>{t("repo.items", { n: treeQ.data.entries.length })}</span>
              </div>
              <div className="code-tree">
                {treeQ.data.entries.length ? (
                  treeQ.data.entries.map((entry) => (
                    <TreeRow
                      key={`${entry.kind}:${entry.path}`}
                      repo={repo}
                      refName={refName}
                      entry={entry}
                    />
                  ))
                ) : (
                  <div className="empty-state compact">{t("repo.empty")}</div>
                )}
              </div>
            </div>
          ) : null}
        </section>
        {showAbout ? <ClonePanel repository={repositoryQ.data.repository} /> : null}
      </div>
    </main>
  );
}
