import { describe, it, expect } from "vitest";
import { participantNames } from "./participants";
import type { CommentThread } from "../shared/types";

const thread = (authors: (string | undefined)[]): CommentThread => ({
  comments: authors.map((a, i) => ({
    commentId: `c${i}`,
    content: "x",
    authorArn: a,
  })),
});

describe("participantNames", () => {
  it("スレッド全体から重複なしの短縮名を抽出する", () => {
    const threads = [
      thread(["arn:aws:iam::1:user/alice", "arn:aws:iam::1:user/bob"]),
      thread(["arn:aws:iam::1:user/alice"]),
    ];
    expect(participantNames(threads)).toEqual(["alice", "bob"]);
  });

  it("authorArn の無いコメントは無視する", () => {
    expect(participantNames([thread([undefined])])).toEqual([]);
  });
});
