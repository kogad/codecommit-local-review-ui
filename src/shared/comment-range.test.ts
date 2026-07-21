import { describe, it, expect } from "vitest";
import {
  formatRangeMarker,
  prependRangeMarker,
  parseRangeMarker,
  stripRangeMarker,
  threadRangeMarker,
  rootCommentId,
} from "./comment-range";

describe("formatRangeMarker", () => {
  it("正準の文字列を返す（絵文字・en-dash・side）", () => {
    expect(formatRangeMarker({ start: 10, end: 15, side: "new" })).toBe(
      "> 📌 **L10–L15** (new)\n\n",
    );
    expect(formatRangeMarker({ start: 3, end: 4, side: "old" })).toBe("> 📌 **L3–L4** (old)\n\n");
  });
});

describe("parseRangeMarker", () => {
  it("new/old を往復できる", () => {
    for (const m of [
      { start: 10, end: 15, side: "new" as const },
      { start: 2, end: 8, side: "old" as const },
    ]) {
      expect(parseRangeMarker(formatRangeMarker(m))).toEqual(m);
    }
  });

  it("複数行本文の先頭マーカーを解析する", () => {
    expect(parseRangeMarker("> 📌 **L2–L5** (old)\n\nline1\nline2")).toEqual({
      start: 2,
      end: 5,
      side: "old",
    });
  });

  it("CRLF・先頭空白・ハイフン入力を許容する", () => {
    expect(parseRangeMarker("> 📌 **L2–L5** (old)\r\n\r\nbody")).toEqual({
      start: 2,
      end: 5,
      side: "old",
    });
    expect(parseRangeMarker("   > 📌 **L2–L5** (new)\n\n")).toEqual({
      start: 2,
      end: 5,
      side: "new",
    });
    expect(parseRangeMarker("> 📌 **L2-L5** (new)")).toEqual({ start: 2, end: 5, side: "new" });
  });

  it("マーカーが無い/不正なら null", () => {
    expect(parseRangeMarker("ただのコメント")).toBeNull();
    expect(parseRangeMarker("")).toBeNull();
    expect(parseRangeMarker("> 📌 **L2–** (new)")).toBeNull(); // 終端欠落
    expect(parseRangeMarker("> 📌 **LX–LY** (new)")).toBeNull(); // 非数値
    expect(parseRangeMarker("> 📌 **L5–L2** (new)")).toBeNull(); // start>end
    expect(parseRangeMarker("> 📌 **L5–L5** (new)")).toBeNull(); // start==end は範囲でない
    expect(parseRangeMarker("> 📌 **L1–L99999999999999999999** (new)")).toBeNull(); // 桁あふれ
    expect(parseRangeMarker("> 📌 **L2–L5** (both)")).toBeNull(); // 不正 side
    expect(parseRangeMarker("head\n> 📌 **L2–L5** (new)")).toBeNull(); // 2行目のマーカー
  });
});

describe("prependRangeMarker", () => {
  it("範囲（start!=end）は本文先頭にマーカーを足す", () => {
    const out = prependRangeMarker("body text", { start: 10, end: 15, side: "new" });
    expect(parseRangeMarker(out)).toEqual({ start: 10, end: 15, side: "new" });
    expect(out.endsWith("body text")).toBe(true);
  });

  it("単一行（start==end）はマーカーを足さない（従来と一致）", () => {
    expect(prependRangeMarker("hi", { start: 7, end: 7, side: "new" })).toBe("hi");
    expect(parseRangeMarker("hi")).toBeNull();
  });
});

describe("stripRangeMarker", () => {
  it("マーカー行と続く空行を除いた本文を返す", () => {
    expect(stripRangeMarker("> 📌 **L10–L15** (new)\n\nこのループは O(n^2)")).toBe(
      "このループは O(n^2)",
    );
  });
  it("マーカーが無ければそのまま返す", () => {
    expect(stripRangeMarker("普通のコメント")).toBe("普通のコメント");
  });
  it("マーカー直後の1空行だけ除去し、本文の余分な空行は保持する", () => {
    expect(stripRangeMarker("> 📌 **L2–L5** (new)\n\n\n本文")).toBe("\n本文");
    expect(stripRangeMarker("> 📌 **L2–L5** (old)\r\n\r\n\r\n本文")).toBe("\r\n本文");
  });
});

describe("threadRangeMarker", () => {
  const loc = (filePosition: number, relativeFileVersion: "AFTER" | "BEFORE") => ({
    filePath: "f",
    filePosition,
    relativeFileVersion,
  });

  it("root のマーカーが location と整合すれば返す", () => {
    expect(
      threadRangeMarker({
        location: loc(15, "AFTER"),
        comments: [{ content: "> 📌 **L10–L15** (new)\n\nbody" }],
      }),
    ).toEqual({ start: 10, end: 15, side: "new" });
  });

  it("end が filePosition と不一致なら null（誤検出防止）", () => {
    expect(
      threadRangeMarker({
        location: loc(99, "AFTER"),
        comments: [{ content: "> 📌 **L10–L15** (new)\n\nb" }],
      }),
    ).toBeNull();
  });

  it("side が relativeFileVersion と不一致なら null", () => {
    expect(
      threadRangeMarker({
        location: loc(15, "BEFORE"),
        comments: [{ content: "> 📌 **L10–L15** (new)\n\nb" }],
      }),
    ).toBeNull();
  });

  it("root は inReplyTo 無しのコメント（配列先頭が返信でも探す）", () => {
    expect(
      threadRangeMarker({
        location: loc(15, "AFTER"),
        comments: [
          { content: "reply", inReplyTo: "x" },
          { content: "> 📌 **L10–L15** (new)\n\nroot" },
        ],
      }),
    ).toEqual({ start: 10, end: 15, side: "new" });
  });

  it("location が無ければ null", () => {
    expect(threadRangeMarker({ comments: [{ content: "> 📌 **L10–L15** (new)" }] })).toBeNull();
  });

  it("root（inReplyTo 無し）が無ければ null（返信を担体にしない）", () => {
    expect(
      threadRangeMarker({
        location: loc(15, "AFTER"),
        comments: [{ content: "> 📌 **L10–L15** (new)", inReplyTo: "x" }],
      }),
    ).toBeNull();
  });
});

describe("rootCommentId", () => {
  it("inReplyTo 無しの id を返す（配列順に依存しない）", () => {
    expect(rootCommentId([{ commentId: "r", inReplyTo: "x" }, { commentId: "root" }])).toBe("root");
  });
  it("root が無ければ undefined", () => {
    expect(rootCommentId([{ commentId: "r", inReplyTo: "x" }])).toBeUndefined();
  });
});
