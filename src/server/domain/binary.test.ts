import { describe, it, expect } from "vitest";
import { isBinaryContent } from "./binary";

describe("isBinaryContent", () => {
  it("NUL バイトを含めばバイナリ", () => {
    expect(isBinaryContent(new Uint8Array([104, 105, 0, 32]))).toBe(true);
  });

  it("テキスト（NUL なし）はバイナリでない", () => {
    expect(isBinaryContent(new TextEncoder().encode("hello\nworld\n"))).toBe(false);
  });

  it("空はバイナリでない", () => {
    expect(isBinaryContent(new Uint8Array([]))).toBe(false);
  });

  it("走査は先頭 8000 バイトまで（それ以降の NUL は無視）", () => {
    const bytes = new Uint8Array(9000).fill(65); // 'A'
    bytes[8500] = 0;
    expect(isBinaryContent(bytes)).toBe(false);
  });
});
