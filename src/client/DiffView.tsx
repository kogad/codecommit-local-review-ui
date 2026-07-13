"use client";

import { DiffEditor, type DiffOnMount, type Monaco } from "@monaco-editor/react";
import { useEffect, useRef } from "react";
import type { editor } from "monaco-editor";
import type { CommentThread, DiffSide } from "../shared/types";
import { relativeFileVersionToSide } from "../shared/comment-position";

type Pane = {
  ed: editor.IStandaloneCodeEditor;
  side: DiffSide;
  decorations: editor.IEditorDecorationsCollection;
};

// スレッドの位置(BEFORE/AFTER + filePosition)を各ペインの行マーカーへ反映する。
// onMount ではなく threads/filePath 変化に追従させるため、外出しの純粋処理にする。
function applyMarkers(monaco: Monaco, panes: Pane[], threads: CommentThread[], filePath: string) {
  for (const { side, decorations } of panes) {
    const lines = threads
      .filter(
        (t) =>
          t.location &&
          t.location.filePath === filePath &&
          relativeFileVersionToSide(t.location.relativeFileVersion) === side,
      )
      .map((t) => t.location!.filePosition);
    decorations.set(
      lines.map((line) => ({
        range: new monaco.Range(line, 1, line, 1),
        options: { isWholeLine: true, className: "comment-line-marker" },
      })),
    );
  }
}

export function DiffView({
  before,
  after,
  language,
  filePath,
  threads,
  onRequestComment,
}: {
  before: string;
  after: string;
  language: string;
  filePath: string;
  threads: CommentThread[];
  onRequestComment: (side: DiffSide, line: number) => void;
}) {
  const monacoRef = useRef<Monaco | null>(null);
  const panesRef = useRef<Pane[]>([]);
  // クリックハンドラは1回だけ登録し、最新のコールバックは ref 経由で参照する。
  const requestRef = useRef(onRequestComment);
  useEffect(() => {
    requestRef.current = onRequestComment;
  }, [onRequestComment]);

  const handleMount: DiffOnMount = (diffEditor, monaco) => {
    monacoRef.current = monaco;
    const setup: { ed: editor.IStandaloneCodeEditor; side: DiffSide }[] = [
      { ed: diffEditor.getOriginalEditor(), side: "original" },
      { ed: diffEditor.getModifiedEditor(), side: "modified" },
    ];
    panesRef.current = setup.map(({ ed, side }) => {
      ed.onMouseDown((e) => {
        const type = e.target.type;
        if (
          type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
          type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS
        ) {
          const line = e.target.position?.lineNumber;
          if (line) requestRef.current(side, line);
        }
      });
      return { ed, side, decorations: ed.createDecorationsCollection([]) };
    });
    applyMarkers(monaco, panesRef.current, threads, filePath);
  };

  // threads(投稿後の再取得)や filePath(ファイル切替)の変化でマーカーを貼り直す。
  useEffect(() => {
    const monaco = monacoRef.current;
    if (monaco) applyMarkers(monaco, panesRef.current, threads, filePath);
  }, [threads, filePath]);

  return (
    <DiffEditor
      height="80vh"
      language={language}
      original={before}
      modified={after}
      theme="vs-dark"
      options={{ readOnly: true, renderSideBySide: true }}
      onMount={handleMount}
    />
  );
}
