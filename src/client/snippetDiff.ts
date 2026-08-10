import { parseDiffFromFile } from "@pierre/diffs";

type SnippetLineType = "add" | "del" | "ctx";

export type SnippetRow = {
  oldNo?: number;
  newNo?: number;
  type: SnippetLineType;
  text: string;
};

function text(value: string): string {
  return value.replace(/\r?\n$/, "");
}

function allRows(path: string, before: string, after: string): SnippetRow[] {
  const diff = parseDiffFromFile(
    { name: path, contents: before },
    { name: path, contents: after },
    { context: Number.MAX_SAFE_INTEGER },
  );
  if (diff.hunks.length === 0) {
    return diff.additionLines.map((value, i) => ({
      oldNo: i + 1,
      newNo: i + 1,
      type: "ctx",
      text: text(value),
    }));
  }

  const rows: SnippetRow[] = [];
  for (const hunk of diff.hunks) {
    for (const content of hunk.hunkContent) {
      if (content.type === "context") {
        for (let i = 0; i < content.lines; i++) {
          rows.push({
            oldNo: content.deletionLineIndex + i + 1,
            newNo: content.additionLineIndex + i + 1,
            type: "ctx",
            text: text(diff.additionLines[content.additionLineIndex + i]),
          });
        }
      } else {
        for (let i = 0; i < content.deletions; i++) {
          rows.push({
            oldNo: content.deletionLineIndex + i + 1,
            type: "del",
            text: text(diff.deletionLines[content.deletionLineIndex + i]),
          });
        }
        for (let i = 0; i < content.additions; i++) {
          rows.push({
            newNo: content.additionLineIndex + i + 1,
            type: "add",
            text: text(diff.additionLines[content.additionLineIndex + i]),
          });
        }
      }
    }
  }
  return rows;
}

// Conversation のスニペットを GitHub と同じ「unified diff の断片」として返す。
// 指定側の [start..end]（1始まりの実ファイル行）に対応する行に加え、変更行と対になる
// 反対側の行（new 側なら直前の削除行、old 側なら直後の追加行）も含めるので、
// 変更行を含む範囲コメントでは赤・緑の両方が出る。範囲が解決できなければ空配列。
// 差分表示本体（DiffFileCard）と同じ Pierre のモデルで分類し、判定のズレを防ぐ。
export function snippetDiffRows(
  path: string,
  before: string,
  after: string,
  side: "old" | "new",
  start: number,
  end: number,
): SnippetRow[] {
  const rows = allRows(path, before, after);
  const lineNoOf = (i: number) => (side === "new" ? rows[i].newNo : rows[i].oldNo);
  const typeOf = (i: number): SnippetLineType => rows[i].type;

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < rows.length; i++) {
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
    while (lastIdx + 1 < rows.length && typeOf(lastIdx + 1) === "add") lastIdx++;
  }

  return rows.slice(firstIdx, lastIdx + 1);
}
