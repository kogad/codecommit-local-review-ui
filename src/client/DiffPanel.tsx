"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { DiffFileCard } from "./DiffFileCard";
import type { DiffMode } from "./GitHubDiff";
import { fileAnchorId } from "./fileAnchor";
import { useT } from "./i18n/useT";
import type { ChangedFile, CommentThread } from "../shared/types";
import type { UiTheme } from "./useSystemTheme";

// ファイルツリー + Unified/Split・折畳ツールバー + DiffFileCard 列 からなる、
// 差分表示の共有シェル。Files changed（全体差分・コメント可）と Commits 詳細
// （コミット差分・読取専用）の双方が同じ描画を使えるようにする。
// toolbarStart / info / children は呼び出し側が差し込む合成スロット。
export function DiffPanel({
  repo,
  prId,
  files,
  beforeCommit,
  afterCommit,
  commentBeforeCommit,
  threads,
  commentable,
  theme,
  mode,
  setMode,
  collapsed,
  setCollapsed,
  keyPrefix,
  toolbarStart,
  info,
  children,
}: {
  repo: string;
  prId: string;
  files: ChangedFile[];
  beforeCommit: string;
  afterCommit: string;
  commentBeforeCommit?: string;
  threads: CommentThread[];
  commentable: boolean;
  theme: UiTheme;
  mode: DiffMode;
  setMode: (mode: DiffMode) => void;
  collapsed: Record<string, boolean>;
  setCollapsed: Dispatch<SetStateAction<Record<string, boolean>>>;
  keyPrefix: string;
  toolbarStart?: ReactNode;
  info?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useT();
  const allCollapsed = files.length > 0 && files.every((f) => collapsed[f.path]);

  return (
    <div>
      <div className="diff-toolbar">
        {toolbarStart}
        <div className="view-switch">
          <button
            type="button"
            className={mode === "unified" ? "gh-btn active" : "gh-btn"}
            onClick={() => setMode("unified")}
          >
            {t("diff.unified")}
          </button>
          <button
            type="button"
            className={mode === "split" ? "gh-btn active" : "gh-btn"}
            onClick={() => setMode("split")}
          >
            {t("diff.split")}
          </button>
        </div>
        <button
          type="button"
          className="gh-btn"
          onClick={() =>
            setCollapsed((prev) => ({
              ...prev,
              ...Object.fromEntries(files.map((f) => [f.path, !allCollapsed])),
            }))
          }
        >
          {allCollapsed ? t("diff.expandAll") : t("diff.collapseAll")}
        </button>
      </div>
      <div className="pr-layout">
        <nav className="file-tree" aria-label={t("pr.changedFiles", { n: files.length })}>
          <strong>{t("pr.changedFiles", { n: files.length })}</strong>
          <ul>
            {files.map((f) => (
              <li key={f.path}>
                <a href={`#${fileAnchorId(f.path)}`}>
                  <span className={`change-badge ${f.changeType}`}>{f.changeType}</span>
                  {f.path}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="diff-column">
          {info}
          {files.length === 0 ? (
            <p className="diff-card-note">{t("pr.noChangedFiles")}</p>
          ) : (
            files.map((f) => (
              <DiffFileCard
                key={`${keyPrefix}:${f.path}`}
                repo={repo}
                prId={prId}
                file={f}
                beforeCommit={beforeCommit}
                afterCommit={afterCommit}
                commentBeforeCommit={commentBeforeCommit}
                threads={threads}
                mode={mode}
                theme={theme}
                collapsed={!!collapsed[f.path]}
                onToggle={() => setCollapsed((prev) => ({ ...prev, [f.path]: !prev[f.path] }))}
                commentable={commentable}
              />
            ))
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
