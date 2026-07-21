import { describe, it, expect } from "vitest";
import { snippetLineTypes } from "./snippetDiff";

const before = "line A\nline B\nline C\n";
const after = "line A\nline B (edited)\nline C\nline D\n";

describe("snippetLineTypes", () => {
  it("new 側: 追加行は add、未変更行は ctx", () => {
    expect(snippetLineTypes("t.txt", before, after, "new", 1, 4)).toEqual([
      "ctx",
      "add",
      "ctx",
      "add",
    ]);
  });

  it("old 側: 削除行は del、未変更行は ctx", () => {
    expect(snippetLineTypes("t.txt", before, after, "old", 1, 3)).toEqual(["ctx", "del", "ctx"]);
  });

  it("範囲がファイル外でも安全に ctx を返す", () => {
    expect(snippetLineTypes("t.txt", before, after, "old", 3, 5)).toEqual(["ctx", "ctx", "ctx"]);
  });
});
