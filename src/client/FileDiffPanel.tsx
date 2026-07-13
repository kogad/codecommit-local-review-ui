"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchFile, postComment } from "./api";
import { languageForPath } from "../shared/language";
import { sideToRelativeFileVersion } from "../shared/comment-position";
import { DiffView } from "./DiffView";
import type { ChangedFile, CommentThread, DiffSide } from "../shared/types";

export function FileDiffPanel({
  repo,
  prId,
  file,
  beforeCommit,
  afterCommit,
  threads,
}: {
  repo: string;
  prId: string;
  file: ChangedFile;
  beforeCommit: string;
  afterCommit: string;
  threads: CommentThread[];
}) {
  const needBefore = file.changeType !== "A"; // 追加ファイルは before 無し
  const needAfter = file.changeType !== "D"; // 削除ファイルは after 無し

  const beforeQ = useQuery({
    queryKey: ["file", repo, prId, file.path, beforeCommit],
    queryFn: () => fetchFile(repo, prId, file.path, beforeCommit),
    enabled: needBefore,
  });
  const afterQ = useQuery({
    queryKey: ["file", repo, prId, file.path, afterCommit],
    queryFn: () => fetchFile(repo, prId, file.path, afterCommit),
    enabled: needAfter,
  });

  if ((needBefore && beforeQ.isPending) || (needAfter && afterQ.isPending)) {
    return <p>ファイルを読み込み中…</p>;
  }
  const err = beforeQ.error ?? afterQ.error;
  if (err) return <p>エラー: {(err as Error).message}</p>;

  const before = needBefore
    ? beforeQ.data!
    : ({ kind: "text", path: file.path, content: "" } as const);
  const after = needAfter
    ? afterQ.data!
    : ({ kind: "text", path: file.path, content: "" } as const);

  if (before.kind !== "text" || after.kind !== "text") {
    const binary = before.kind === "binary" || after.kind === "binary";
    const reason = binary ? "バイナリファイル" : "大きすぎるファイル（6MiB超）";
    return (
      <p>
        {file.path}: {reason}のため差分は表示しません（変更あり）。
      </p>
    );
  }

  return (
    <FileDiff
      repo={repo}
      prId={prId}
      file={file}
      beforeCommit={beforeCommit}
      afterCommit={afterCommit}
      threads={threads}
      beforeText={before.content}
      afterText={after.content}
    />
  );
}

function FileDiff({
  repo,
  prId,
  file,
  beforeCommit,
  afterCommit,
  threads,
  beforeText,
  afterText,
}: {
  repo: string;
  prId: string;
  file: ChangedFile;
  beforeCommit: string;
  afterCommit: string;
  threads: CommentThread[];
  beforeText: string;
  afterText: string;
}) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<{ side: DiffSide; line: number } | null>(null);
  const [text, setText] = useState("");

  const mutation = useMutation({
    mutationFn: (content: string) =>
      postComment(repo, prId, {
        content,
        beforeCommitId: beforeCommit,
        afterCommitId: afterCommit,
        location: {
          filePath: file.path,
          filePosition: pending!.line,
          relativeFileVersion: sideToRelativeFileVersion(pending!.side),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comments", repo, prId] });
      setPending(null);
      setText("");
    },
  });

  return (
    <div>
      {pending ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) mutation.mutate(text.trim());
          }}
          style={{ marginBottom: "0.5rem" }}
        >
          <span style={{ marginRight: "0.5rem" }}>
            {file.path} : {sideToRelativeFileVersion(pending.side)} {pending.line}行目にコメント
          </span>
          <input value={text} onChange={(e) => setText(e.target.value)} style={{ width: "50%" }} />
          <button type="submit" disabled={mutation.isPending}>
            投稿
          </button>
          <button type="button" onClick={() => setPending(null)}>
            取消
          </button>
        </form>
      ) : (
        <p style={{ color: "#8aa", fontSize: "0.85rem" }}>
          行番号をクリックしてコメントを追加できます。
        </p>
      )}
      <DiffView
        before={beforeText}
        after={afterText}
        language={languageForPath(file.path)}
        filePath={file.path}
        threads={threads}
        onRequestComment={(side, line) => setPending({ side, line })}
      />
    </div>
  );
}
