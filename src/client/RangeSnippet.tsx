"use client";

import { useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchRepositoryFile } from "./api";
import { snippetDiffRows, type SnippetRow } from "./snippetDiff";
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
  const otherCommit = side === "new" ? beforeCommit : afterCommit;
  const q = useQuery({
    queryKey: ["file", repo, prId, path, commit],
    queryFn: () => fetchRepositoryFile(repo, commit, path),
    enabled: open,
  });
  // diff の背景色付けに使う反対側の全文（DiffFileCard とクエリキーを共有しキャッシュを再利用）。
  // 取得できない場合（追加/削除ファイル等）は色無しで表示にフォールバックする。
  const otherQ = useQuery({
    queryKey: ["file", repo, prId, path, otherCommit],
    queryFn: () => fetchRepositoryFile(repo, otherCommit, path),
    enabled: open,
    retry: false,
  });
  // GitHub と同じ unified diff の断片（削除行も含む）。反対側が未取得の間や
  // 範囲が解決できないときは null → 色無しの素の行表示にフォールバックする。
  const rows: SnippetRow[] | null = useMemo(() => {
    if (q.data?.kind !== "text") return null;
    // 反対側が取得エラー = そのコミットにファイルが無い（追加/削除）とみなし、空ファイルと比較する。
    const otherText = otherQ.data?.kind === "text" ? otherQ.data.content : otherQ.error ? "" : null;
    if (otherText === null) return null;
    const beforeText = side === "new" ? otherText : q.data.content;
    const afterText = side === "new" ? q.data.content : otherText;
    const r = snippetDiffRows(path, beforeText, afterText, side, start, end);
    return r.length > 0 ? r : null;
  }, [q.data, otherQ.data, otherQ.error, path, side, start, end]);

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
  } else if (rows) {
    // unified diff 断片（GitHub 同様、旧/新の行番号2列 + +/- マーカー + diff 背景色）
    const shown = rows.slice(0, MAX_SNIPPET_LINES);
    const hidden = rows.length - shown.length;
    body = (
      <pre className="snippet-code">
        {shown.map((r, i) => (
          <div key={i} className={`snippet-line ${r.type}`}>
            <span className="snippet-ln">{r.oldNo ?? ""}</span>
            <span className="snippet-ln">{r.newNo ?? ""}</span>
            <span className="snippet-marker">
              {r.type === "add" ? "+" : r.type === "del" ? "-" : " "}
            </span>
            <span className="snippet-src">{r.text}</span>
          </div>
        ))}
        {hidden > 0 ? <div className="snippet-more">{t("snippet.more", { n: hidden })}</div> : null}
      </pre>
    );
  } else {
    // diff を構成できない場合のフォールバック: コメント対象側の素の行（色無し）。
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
            <div key={from + i} className="snippet-line ctx">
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
