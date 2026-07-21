import { describe, it, expect } from "vitest";
import { snippetDiffRows } from "./snippetDiff";

const before = "line A\nline B\nline C\n";
const after = "line A\nline B (edited)\nline C\nline D\n";

describe("snippetDiffRows", () => {
  it("new 側の範囲: 変更行の削除側（赤）も含む diff 断片を返す", () => {
    expect(snippetDiffRows("t.txt", before, after, "new", 2, 4)).toEqual([
      { oldNo: 2, newNo: undefined, type: "del", text: "line B" },
      { oldNo: undefined, newNo: 2, type: "add", text: "line B (edited)" },
      { oldNo: 3, newNo: 3, type: "ctx", text: "line C" },
      { oldNo: undefined, newNo: 4, type: "add", text: "line D" },
    ]);
  });

  it("old 側の削除行: 対になる追加側（緑）も含む", () => {
    expect(snippetDiffRows("t.txt", before, after, "old", 2, 2)).toEqual([
      { oldNo: 2, newNo: undefined, type: "del", text: "line B" },
      { oldNo: undefined, newNo: 2, type: "add", text: "line B (edited)" },
    ]);
  });

  it("未変更行だけの範囲は ctx のみ", () => {
    expect(snippetDiffRows("t.txt", before, after, "new", 1, 1)).toEqual([
      { oldNo: 1, newNo: 1, type: "ctx", text: "line A" },
    ]);
  });

  it("範囲がファイル外なら空配列", () => {
    expect(snippetDiffRows("t.txt", before, after, "new", 5, 6)).toEqual([]);
  });

  it("複数行の変更でも削除群・追加群を丸ごと含む", () => {
    const b = "a\nX1\nX2\nz\n";
    const a = "a\nY1\nY2\nz\n";
    expect(snippetDiffRows("t.txt", b, a, "new", 2, 3)).toEqual([
      { oldNo: 2, newNo: undefined, type: "del", text: "X1" },
      { oldNo: 3, newNo: undefined, type: "del", text: "X2" },
      { oldNo: undefined, newNo: 2, type: "add", text: "Y1" },
      { oldNo: undefined, newNo: 3, type: "add", text: "Y2" },
    ]);
    expect(snippetDiffRows("t.txt", b, a, "old", 2, 3)).toEqual([
      { oldNo: 2, newNo: undefined, type: "del", text: "X1" },
      { oldNo: 3, newNo: undefined, type: "del", text: "X2" },
      { oldNo: undefined, newNo: 2, type: "add", text: "Y1" },
      { oldNo: undefined, newNo: 3, type: "add", text: "Y2" },
    ]);
  });
});
