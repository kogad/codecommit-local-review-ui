"use client";

import { DiffEditor } from "@monaco-editor/react";

export function DiffView({
  before,
  after,
  language,
}: {
  before: string;
  after: string;
  language: string;
}) {
  return (
    <DiffEditor
      height="80vh"
      language={language}
      original={before}
      modified={after}
      theme="vs-dark"
      options={{ readOnly: true, renderSideBySide: true }}
    />
  );
}
