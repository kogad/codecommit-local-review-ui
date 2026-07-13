"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchFile } from "./api";
import { languageForPath } from "../shared/language";
import { DiffView } from "./DiffView";
import type { ChangedFile } from "../shared/types";

export function FileDiffPanel({
  repo,
  prId,
  file,
  beforeCommit,
  afterCommit,
}: {
  repo: string;
  prId: string;
  file: ChangedFile;
  beforeCommit: string;
  afterCommit: string;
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
    <DiffView before={before.content} after={after.content} language={languageForPath(file.path)} />
  );
}
