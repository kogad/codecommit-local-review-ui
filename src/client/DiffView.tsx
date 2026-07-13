"use client";

import { DiffEditor, type DiffOnMount } from "@monaco-editor/react";
import type { CommentThread, DiffSide } from "../shared/types";
import { relativeFileVersionToSide } from "../shared/comment-position";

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
  const handleMount: DiffOnMount = (editor, monaco) => {
    const panes = [
      { ed: editor.getOriginalEditor(), side: "original" as DiffSide },
      { ed: editor.getModifiedEditor(), side: "modified" as DiffSide },
    ];
    for (const { ed, side } of panes) {
      const lines = threads
        .filter(
          (t) =>
            t.location &&
            t.location.filePath === filePath &&
            relativeFileVersionToSide(t.location.relativeFileVersion) === side,
        )
        .map((t) => t.location!.filePosition);
      ed.createDecorationsCollection(
        lines.map((line) => ({
          range: new monaco.Range(line, 1, line, 1),
          options: { isWholeLine: true, className: "comment-line-marker" },
        })),
      );
      ed.onMouseDown((e) => {
        const type = e.target.type;
        if (
          type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
          type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS
        ) {
          const line = e.target.position?.lineNumber;
          if (line) onRequestComment(side, line);
        }
      });
    }
  };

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
