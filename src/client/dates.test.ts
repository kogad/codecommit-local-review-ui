import { describe, it, expect } from "vitest";
import { formatDate } from "./dates";

describe("formatDate", () => {
  it("en は Jul 13, 2026 形式", () => {
    expect(formatDate("2026-07-13T10:00:00.000Z", "en")).toBe("Jul 13, 2026");
  });

  it("ja は 2026年7月13日 形式", () => {
    expect(formatDate("2026-07-13T10:00:00.000Z", "ja")).toBe("2026年7月13日");
  });

  it("undefined は undefined を返す", () => {
    expect(formatDate(undefined, "en")).toBeUndefined();
  });
});
