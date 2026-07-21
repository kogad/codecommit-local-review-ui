import { generateDiffFile } from "@git-diff-view/file";

type SnippetLineType = "add" | "del" | "ctx";

export type SnippetRow = {
  oldNo?: number;
  newNo?: number;
  type: SnippetLineType;
  text: string;
};

// @git-diff-view の DiffLineType（0/undefined=Context, 1=Add, 2=Delete）
const TYPE_MAP: Record<number, SnippetLineType> = { 1: "add", 2: "del" };

// Conversation のスニペットを GitHub と同じ「unified diff の断片」として返す。
// 指定側の [start..end]（1始まりの実ファイル行）に対応する行に加え、変更行と対になる
// 反対側の行（new 側なら直前の削除行、old 側なら直後の追加行）も含めるので、
// 変更行を含む範囲コメントでは赤・緑の両方が出る。範囲が解決できなければ空配列。
// 差分表示本体（DiffFileCard）と同じエンジンで分類し、判定のズレを防ぐ。
export function snippetDiffRows(
  path: string,
  before: string,
  after: string,
  side: "old" | "new",
  start: number,
  end: number,
): SnippetRow[] {
  const file = generateDiffFile(path, before, path, after, "plaintext", "plaintext");
  file.initTheme("light");
  file.init();
  file.buildUnifiedDiffLines();

  const total = file.unifiedLineLength;
  const lineNoOf = (i: number) => {
    const l = file.getUnifiedLine(i);
    return side === "new" ? l.newLineNumber : l.oldLineNumber;
  };
  const typeOf = (i: number): SnippetLineType =>
    TYPE_MAP[file.getUnifiedLine(i).diff?.type ?? 0] ?? "ctx";

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < total; i++) {
    const n = lineNoOf(i);
    if (n === start && firstIdx === -1) firstIdx = i;
    if (n === end) lastIdx = i;
  }
  if (firstIdx === -1 || lastIdx === -1 || firstIdx > lastIdx) return [];

  // 変更行と対になる反対側の行まで範囲を広げる（unified では削除群→追加群の順）。
  if (side === "new" && typeOf(firstIdx) === "add") {
    while (firstIdx > 0 && typeOf(firstIdx - 1) === "del") firstIdx--;
  }
  if (side === "old" && typeOf(lastIdx) === "del") {
    while (lastIdx + 1 < total && typeOf(lastIdx + 1) === "add") lastIdx++;
  }

  const rows: SnippetRow[] = [];
  for (let i = firstIdx; i <= lastIdx; i++) {
    const l = file.getUnifiedLine(i);
    rows.push({
      oldNo: l.oldLineNumber,
      newNo: l.newLineNumber,
      type: TYPE_MAP[l.diff?.type ?? 0] ?? "ctx",
      text: (l.value ?? "").replace(/\r?\n$/, ""),
    });
  }
  return rows;
}
