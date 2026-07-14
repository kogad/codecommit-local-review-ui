import { describe, it, expect } from "vitest";
import { fileAnchorId } from "./fileAnchor";

describe("fileAnchorId", () => {
  it("percent エスケープを含まない（fragment decode 後も id と一致する）", () => {
    const id = fileAnchorId("todo/go.mod");
    expect(id).not.toContain("%");
    // ブラウザは href の fragment を decode してから id 照合するので、
    // decode しても同じ文字列であること（= 一致してジャンプできる）。
    expect(decodeURIComponent(id)).toBe(id);
  });

  it("スラッシュ等の記号を安全な文字に置換する", () => {
    expect(fileAnchorId("todo/go.mod")).toBe("file-todo-go.mod");
    expect(fileAnchorId("src/a b.ts")).toBe("file-src-a-b.ts");
    expect(fileAnchorId("README.md")).toBe("file-README.md");
  });
});
