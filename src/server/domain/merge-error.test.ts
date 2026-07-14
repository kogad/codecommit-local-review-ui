import { describe, it, expect } from "vitest";
import { describeMergeError } from "./merge-error";

describe("describeMergeError", () => {
  it("承認ルール未充足は 409 と MERGE_UNAPPROVED", () => {
    expect(describeMergeError({ name: "PullRequestApprovalRulesNotSatisfiedException" })).toEqual({
      status: 409,
      code: "MERGE_UNAPPROVED",
    });
  });

  it("source tip 差異と並行更新は 409 と STALE_SOURCE", () => {
    expect(describeMergeError({ name: "TipOfSourceReferenceIsDifferentException" })).toEqual({
      status: 409,
      code: "STALE_SOURCE",
    });
    expect(describeMergeError({ name: "ConcurrentReferenceUpdateException" })).toEqual({
      status: 409,
      code: "STALE_SOURCE",
    });
  });

  it("クローズ済みは 409 と PR_CLOSED", () => {
    expect(describeMergeError({ name: "PullRequestAlreadyClosedException" })).toEqual({
      status: 409,
      code: "PR_CLOSED",
    });
  });

  it("手動マージ必須（競合）は 409 と MERGE_CONFLICT", () => {
    expect(describeMergeError({ name: "ManualMergeRequiredException" })).toEqual({
      status: 409,
      code: "MERGE_CONFLICT",
    });
  });

  it("コミットメッセージ長超過は 400 と VALIDATION", () => {
    expect(describeMergeError({ name: "CommitMessageLengthExceededException" })).toEqual({
      status: 400,
      code: "VALIDATION",
    });
  });

  it("その他/非オブジェクトは null", () => {
    expect(describeMergeError({ name: "SomethingElseException" })).toBeNull();
    expect(describeMergeError(null)).toBeNull();
  });
});
