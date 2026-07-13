import { describe, it, expect } from "vitest";
import { languageForPath } from "./language";

describe("languageForPath", () => {
  it("拡張子から言語IDを返す", () => {
    expect(languageForPath("src/app.ts")).toBe("typescript");
    expect(languageForPath("page.tsx")).toBe("typescript");
    expect(languageForPath("README.md")).toBe("markdown");
    expect(languageForPath("data.json")).toBe("json");
    expect(languageForPath("main.py")).toBe("python");
  });

  it("未知の拡張子・拡張子なしは plaintext", () => {
    expect(languageForPath("a.unknownext")).toBe("plaintext");
    expect(languageForPath("Dockerfile")).toBe("plaintext");
  });

  it("大文字拡張子も判定する", () => {
    expect(languageForPath("STYLE.CSS")).toBe("css");
  });
});
