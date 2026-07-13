import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import { CodeCommitClient, GetFileCommand } from "@aws-sdk/client-codecommit";
import { getFileContent } from "./file";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getFileContent", () => {
  it("テキストは UTF-8 デコードして返す", async () => {
    ccMock.on(GetFileCommand).resolves({
      fileContent: new TextEncoder().encode("line1\nline2\n"),
    });
    const result = await getFileContent(new CodeCommitClient({}), "repo-a", "c1", "README.md");
    expect(result).toEqual({ kind: "text", path: "README.md", content: "line1\nline2\n" });
  });

  it("NUL を含む内容はバイナリ扱い（内容は返さない）", async () => {
    ccMock.on(GetFileCommand).resolves({
      fileContent: new Uint8Array([1, 2, 0, 3]),
    });
    const result = await getFileContent(new CodeCommitClient({}), "repo-a", "c1", "logo.png");
    expect(result).toEqual({ kind: "binary", path: "logo.png" });
  });

  it("FileTooLargeException は too-large として返す", async () => {
    const err = new Error("too large");
    err.name = "FileTooLargeException";
    ccMock.on(GetFileCommand).rejects(err);
    const result = await getFileContent(new CodeCommitClient({}), "repo-a", "c1", "big.bin");
    expect(result).toEqual({ kind: "too-large", path: "big.bin" });
  });
});
