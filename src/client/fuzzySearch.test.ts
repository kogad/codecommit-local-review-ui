import { describe, it, expect } from "vitest";
import { fuzzyMatch, fuzzySearch, highlightSegments } from "./fuzzySearch";

describe("fuzzyMatch", () => {
  it("クエリの文字が順番通りに含まれていればマッチする", () => {
    expect(fuzzyMatch("gh", "github")).not.toBeNull();
  });

  it("クエリの文字が順番通りに含まれていなければマッチしない", () => {
    expect(fuzzyMatch("hg", "github")).toBeNull();
  });

  it("含まれない文字があればマッチしない", () => {
    expect(fuzzyMatch("xyz", "github")).toBeNull();
  });

  it("大文字小文字を区別しない", () => {
    expect(fuzzyMatch("GH", "GitHub")).not.toBeNull();
  });

  it("空クエリは常にマッチしてスコア0・indicesは空", () => {
    expect(fuzzyMatch("", "anything")).toEqual({ score: 0, indices: [] });
  });

  it("マッチした位置を indices として返す", () => {
    expect(fuzzyMatch("gh", "github")?.indices).toEqual([0, 3]);
  });

  it("連続一致は分散した一致よりスコアが高い", () => {
    const contiguous = fuzzyMatch("git", "gitlab");
    const scattered = fuzzyMatch("git", "g-i-t-hub");
    expect(contiguous).not.toBeNull();
    expect(scattered).not.toBeNull();
    expect(contiguous!.score > scattered!.score).toBe(true);
  });
});

describe("fuzzySearch", () => {
  const items = ["github", "gitlab", "bitbucket"];
  const getText = (s: string) => s;

  it("マッチしない要素を除外する", () => {
    expect(fuzzySearch(items, "git", getText).map((r) => r.item)).toEqual(["github", "gitlab"]);
  });

  it("スコアの高い順に並べ替える", () => {
    const result = fuzzySearch(["xgitx", "git"], "git", getText);
    expect(result.map((r) => r.item)).toEqual(["git", "xgitx"]);
  });

  it("各結果にマッチ位置の indices を含む", () => {
    const result = fuzzySearch(["github"], "gh", getText);
    expect(result).toEqual([{ item: "github", indices: [0, 3] }]);
  });

  it("空クエリは全件をそのままの順序・indices空で返す", () => {
    expect(fuzzySearch(items, "", getText)).toEqual(items.map((item) => ({ item, indices: [] })));
    expect(fuzzySearch(items, "   ", getText)).toEqual(
      items.map((item) => ({ item, indices: [] })),
    );
  });
});

describe("highlightSegments", () => {
  it("indices が空ならマッチなしの1セグメントを返す", () => {
    expect(highlightSegments("github", [])).toEqual([{ text: "github", matched: false }]);
  });

  it("先頭からのマッチをハイライトセグメントに分ける", () => {
    expect(highlightSegments("github", [0, 1])).toEqual([
      { text: "gi", matched: true },
      { text: "thub", matched: false },
    ]);
  });

  it("飛び飛びのマッチを複数セグメントに分ける", () => {
    expect(highlightSegments("github", [0, 5])).toEqual([
      { text: "g", matched: true },
      { text: "ithu", matched: false },
      { text: "b", matched: true },
    ]);
  });
});
