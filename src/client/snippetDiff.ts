import { generateDiffFile } from "@git-diff-view/file";

export type SnippetLineType = "add" | "del" | "ctx";

// @git-diff-view の DiffLineType（0=Context, 1=Add, 2=Delete, 3=Hunk）
const TYPE_MAP: Record<number, SnippetLineType> = { 1: "add", 2: "del" };
// SplitSide（old=1, new=2）。react パッケージの enum と同値。
const SIDE = { old: 1, new: 2 } as const;

// Conversation のスニペットに GitHub と同じ diff 背景色を付けるため、
// before/after 全文から [start..end]（1始まり、指定側の実ファイル行）の各行種別を返す。
// 差分表示本体（DiffFileCard）と同じエンジンで分類し、判定のズレを防ぐ。
export function snippetLineTypes(
  path: string,
  before: string,
  after: string,
  side: "old" | "new",
  start: number,
  end: number,
): SnippetLineType[] {
  const file = generateDiffFile(path, before, path, after, "plaintext", "plaintext");
  file.initTheme("light");
  file.init();
  file.buildSplitDiffLines();
  const types: SnippetLineType[] = [];
  for (let n = start; n <= end; n++) {
    const line = file.getSplitLineByLineNumber(n, SIDE[side]);
    types.push(TYPE_MAP[line?.diff?.type ?? 0] ?? "ctx");
  }
  return types;
}
