import { describe, it, expect } from "vitest";
import { toChangedFiles } from "./diff";

describe("toChangedFiles", () => {
  it("変更(M)は before/after 両方の blob と path を持つ", () => {
    const result = toChangedFiles([
      {
        beforeBlob: { blobId: "b1", path: "README.md", mode: "100644" },
        afterBlob: { blobId: "a1", path: "README.md", mode: "100644" },
        changeType: "M",
      },
    ]);
    expect(result).toEqual([
      { path: "README.md", changeType: "M", beforeBlobId: "b1", afterBlobId: "a1" },
    ]);
  });

  it("追加(A)は afterBlob のみ、path は afterBlob 由来", () => {
    const result = toChangedFiles([
      { afterBlob: { blobId: "a1", path: "new.ts" }, changeType: "A" },
    ]);
    expect(result).toEqual([
      { path: "new.ts", changeType: "A", beforeBlobId: undefined, afterBlobId: "a1" },
    ]);
  });

  it("削除(D)は beforeBlob のみ、path は beforeBlob 由来", () => {
    const result = toChangedFiles([
      { beforeBlob: { blobId: "b1", path: "old.ts" }, changeType: "D" },
    ]);
    expect(result).toEqual([
      { path: "old.ts", changeType: "D", beforeBlobId: "b1", afterBlobId: undefined },
    ]);
  });

  it("path を特定できない差分は除外する", () => {
    const result = toChangedFiles([{ changeType: "M" }]);
    expect(result).toEqual([]);
  });
});
