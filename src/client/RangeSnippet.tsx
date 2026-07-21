"use client";

import { useState } from "react";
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
  const [open, setOpen] = useState(false);
  const commit = side === "new" ? afterCommit : beforeCommit;
  const q = useQuery({
    queryKey: ["file", repo, prId, path, commit],
    queryFn: () => fetchFile(repo, prId, path, commit),
    enabled: open,
  });

  if (!open) {
    return (
      <button type="button" className="gh-btn snippet-toggle" onClick={() => setOpen(true)}>
        {t("snippet.show")}
      </button>
    );
  }

  const hideBtn = (
    <button type="button" className="gh-btn snippet-toggle" onClick={() => setOpen(false)}>
      {t("snippet.hide")}
    </button>
  );

  if (q.isPending) {
    return (
      <div className="range-snippet">
        {hideBtn}
        <p className="diff-card-note">{t("diff.fileLoading")}</p>
      </div>
    );
  }
  if (q.error || q.data?.kind !== "text") {
    return (
      <div className="range-snippet">
        {hideBtn}
        <p className="diff-card-note">{t("snippet.unavailable")}</p>
      </div>
    );
  }

  const lines = q.data.content.split("\n");
  if (start > lines.length) {
    return (
      <div className="range-snippet">
        {hideBtn}
        <p className="diff-card-note">{t("snippet.outOfRange")}</p>
      </div>
    );
  }
  const from = start - 1;
  const to = Math.min(end, lines.length);
  const shown = lines.slice(from, Math.min(to, from + MAX_SNIPPET_LINES));
  const hidden = to - from - shown.length;

  return (
    <div className="range-snippet">
      {hideBtn}
      <pre className="snippet-code">
        {shown.map((ln, i) => (
          <div key={from + i} className="snippet-line">
            <span className="snippet-ln">{from + i + 1}</span>
            <span className="snippet-src">{ln.replace(/\r$/, "")}</span>
          </div>
        ))}
        {hidden > 0 ? <div className="snippet-more">{t("snippet.more", { n: hidden })}</div> : null}
      </pre>
    </div>
  );
}
