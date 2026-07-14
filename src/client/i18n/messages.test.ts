import { describe, it, expect } from "vitest";
import { messages, translate, detectLocale } from "./messages";

describe("translate", () => {
  it("パラメータを補間する", () => {
    expect(translate(messages.en, "pr.wantMerge", { author: "a", src: "s", dest: "d" })).toBe(
      "a wants to merge s → d",
    );
    expect(translate(messages.ja, "pr.wantMerge", { author: "a", src: "s", dest: "d" })).toBe(
      "a が s → d へのマージを希望しています",
    );
  });

  it("パラメータ無しはそのまま返す", () => {
    expect(translate(messages.ja, "approval.approve")).toBe("承認");
    expect(translate(messages.en, "approval.approve")).toBe("Approve");
  });

  it("欠落キーはキー文字列を返す", () => {
    // @ts-expect-error 存在しないキーの実行時フォールバックを検証
    expect(translate(messages.en, "does.not.exist")).toBe("does.not.exist");
  });

  it("ja と en は同じキー集合を持つ", () => {
    expect(Object.keys(messages.ja).sort()).toEqual(Object.keys(messages.en).sort());
  });
});

describe("detectLocale", () => {
  it("ja* は ja、それ以外は en、未定義は en", () => {
    expect(detectLocale("ja")).toBe("ja");
    expect(detectLocale("ja-JP")).toBe("ja");
    expect(detectLocale("en-US")).toBe("en");
    expect(detectLocale("fr")).toBe("en");
    expect(detectLocale(undefined)).toBe("en");
  });
});
