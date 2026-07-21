import { describe, it, expect } from "vitest";
import { parseTab, TABS, DEFAULT_TAB } from "./prTabs";

describe("parseTab", () => {
  it("有効なタブ値はそのまま返す", () => {
    expect(parseTab("conversation")).toBe("conversation");
    expect(parseTab("commits")).toBe("commits");
    expect(parseTab("files")).toBe("files");
  });

  it("null / undefined は既定タブにフォールバックする", () => {
    expect(parseTab(null)).toBe(DEFAULT_TAB);
    expect(parseTab(undefined)).toBe(DEFAULT_TAB);
  });

  it("不正値・空文字は既定タブにフォールバックする", () => {
    expect(parseTab("bogus")).toBe(DEFAULT_TAB);
    expect(parseTab("")).toBe(DEFAULT_TAB);
    expect(parseTab("Files")).toBe(DEFAULT_TAB); // 大文字は不一致
  });

  it("既定タブは conversation", () => {
    expect(DEFAULT_TAB).toBe("conversation");
  });

  it("TABS は3タブを正しい順で持つ", () => {
    expect(TABS).toEqual(["conversation", "commits", "files"]);
  });
});
