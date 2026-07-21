"use client";

import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchFile } from "./api";
import { useT } from "./i18n/useT";
import type { RangeSide } from "../shared/comment-range";

const MAX_SNIPPET_LINES = 20;

// Conversation タブでレビューコメントが参照する行のコード断片（GitHub の引用スニペット相当）。
// 既定は折り畳み（"Show code"）。展開時のみファイルを取得し、DiffFileCard と同じクエリキー
// でキャッシュを共有する。表示行数は上限を設け、範囲外/バイナリ/大きすぎは注記にフォールバック。
export function RangeSnippet({
  repo,
  prId,
  path,
  side,
  start,
  end,
  beforeCommit,
  afterCommit,
}: {
  repo: string;
  prId: string;
  path: string;
  side: RangeSide;
  start: number;
  end: number;
  beforeCommit: string;
  afterCommit: string;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(true); // 既定でコードを表示（折りたたみは可能）
  const regionId = useId();
  const rangeLabel = start === end ? `L${start}` : `L${start}–L${end}`;
  const commit = side === "new" ? afterCommit : beforeCommit;
  const q = useQuery({
    queryKey: ["file", repo, prId, path, commit],
    queryFn: () => fetchFile(repo, prId, path, commit),
    enabled: open,
  });

  const toggle = (
    <button
      type="button"
      className="gh-btn snippet-toggle"
      aria-expanded={open}
      aria-controls={open ? regionId : undefined}
      aria-label={`${open ? t("snippet.hide") : t("snippet.show")}: ${path} ${rangeLabel}`}
      onClick={() => setOpen((o) => !o)}
    >
      {open ? t("snippet.hide") : t("snippet.show")}
    </button>
  );

  if (!open) return toggle;

  let body;
  if (q.isPending) {
    body = <p className="diff-card-note">{t("diff.fileLoading")}</p>;
  } else if (q.error || q.data?.kind !== "text") {
    body = <p className="diff-card-note">{t("snippet.unavailable")}</p>;
  } else {
    // 末尾の改行が生む「幻の空行」を落としてから範囲を判定する。
    const raw = q.data.content.split("\n");
    const lines = raw.length > 0 && raw[raw.length - 1] === "" ? raw.slice(0, -1) : raw;
    if (start < 1 || start > lines.length) {
      body = <p className="diff-card-note">{t("snippet.outOfRange")}</p>;
    } else {
      const from = start - 1;
      const to = Math.min(end, lines.length);
      const shown = lines.slice(from, Math.min(to, from + MAX_SNIPPET_LINES));
      const hidden = to - from - shown.length;
      body = (
        <pre className="snippet-code">
          {shown.map((ln, i) => (
            <div key={from + i} className="snippet-line">
              <span className="snippet-ln">{from + i + 1}</span>
              <span className="snippet-src">{ln.replace(/\r$/, "")}</span>
            </div>
          ))}
          {hidden > 0 ? (
            <div className="snippet-more">{t("snippet.more", { n: hidden })}</div>
          ) : null}
        </pre>
      );
    }
  }

  return (
    <div className="range-snippet" id={regionId}>
      {toggle}
      {body}
    </div>
  );
}
