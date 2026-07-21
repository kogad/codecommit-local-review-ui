import { describe, it, expect } from "vitest";
import { draftKey, loadDraft, saveDraft, type DraftStorage } from "./drafts";

function fakeStorage(): DraftStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function throwingStorage(): DraftStorage {
  return {
    getItem: () => {
      throw new Error("boom");
    },
    setItem: () => {
      throw new Error("boom");
    },
    removeItem: () => {
      throw new Error("boom");
    },
  };
}

describe("draftKey", () => {
  it("名前空間と schema version を含む", () => {
    const k = draftKey.conversation("repo", "1");
    expect(k).toContain("cc-review-draft");
    expect(k).toContain("v1");
  });

  it("同一入力で安定・別入力で別キー", () => {
    const a = draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 10);
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 10)).toBe(a);
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 11)).not.toBe(a); // 別行
    expect(draftKey.inline("repo", "1", "b", "a", "src/y.ts", "AFTER", 10)).not.toBe(a); // 別ファイル
    expect(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "BEFORE", 10)).not.toBe(a); // 別version
  });

  it("commit 対が変わると inline キーが変わる（誤投稿防止）", () => {
    const a = draftKey.inline("repo", "1", "b1", "a1", "src/x.ts", "AFTER", 10);
    const b = draftKey.inline("repo", "1", "b2", "a2", "src/x.ts", "AFTER", 10);
    expect(a).not.toBe(b);
  });

  it("inlineRange は安定・start/end 変化で別キー", () => {
    const a = draftKey.inlineRange("repo", "1", "b", "a", "src/x.ts", "AFTER", 10, 14);
    expect(draftKey.inlineRange("repo", "1", "b", "a", "src/x.ts", "AFTER", 10, 14)).toBe(a);
    expect(draftKey.inlineRange("repo", "1", "b", "a", "src/x.ts", "AFTER", 11, 14)).not.toBe(a);
    expect(draftKey.inlineRange("repo", "1", "b", "a", "src/x.ts", "AFTER", 10, 15)).not.toBe(a);
  });

  it("inlineRange は同アンカーの単一行 inline と衝突しない", () => {
    const range = draftKey.inlineRange("repo", "1", "b", "a", "src/x.ts", "AFTER", 10, 14);
    expect(range).not.toBe(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 14));
    expect(range).not.toBe(draftKey.inline("repo", "1", "b", "a", "src/x.ts", "AFTER", 10));
  });

  it("区切り文字を含む値でもキーが衝突しない（全セグメント encode）", () => {
    expect(draftKey.conversation("a:b", "c")).not.toBe(draftKey.conversation("a", "b:c"));
  });

  it("生の区切り文字はキーに残らない", () => {
    const k = draftKey.inline("repo", "1", "b", "a", "src/a:b.ts", "AFTER", 10);
    expect(k).not.toContain("a:b.ts");
  });

  it("reply キーは root comment id で決まる", () => {
    expect(draftKey.reply("c1")).toBe(draftKey.reply("c1"));
    expect(draftKey.reply("c1")).not.toBe(draftKey.reply("c2"));
  });
});

describe("saveDraft / loadDraft", () => {
  it("非空を保存し読み出せる", () => {
    const s = fakeStorage();
    saveDraft(s, "k", "hello");
    expect(loadDraft(s, "k")).toBe("hello");
  });

  it("空文字はキーを削除する", () => {
    const s = fakeStorage();
    saveDraft(s, "k", "hello");
    saveDraft(s, "k", "");
    expect(s.map.has("k")).toBe(false);
    expect(loadDraft(s, "k")).toBe("");
  });

  it("未保存キーは空文字を返す", () => {
    expect(loadDraft(fakeStorage(), "missing")).toBe("");
  });

  it("storage が throw しても loadDraft は空文字を返す", () => {
    expect(loadDraft(throwingStorage(), "k")).toBe("");
  });

  it("storage が throw しても saveDraft は例外を投げない", () => {
    expect(() => saveDraft(throwingStorage(), "k", "x")).not.toThrow();
    expect(() => saveDraft(throwingStorage(), "k", "")).not.toThrow();
  });
});
