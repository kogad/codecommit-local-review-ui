import { describe, it, expect } from "vitest";
import { describeApprovalError } from "./approval-error";

describe("describeApprovalError", () => {
  it("自PR承認は 409 と案内", () => {
    const r = describeApprovalError({ name: "PullRequestCannotBeApprovedByAuthorException" });
    expect(r?.status).toBe(409);
    expect(r?.message).toContain("承認できません");
  });

  it("revision 陳腐化は 409 と再読み込み案内", () => {
    const r = describeApprovalError({ name: "RevisionNotCurrentException" });
    expect(r?.status).toBe(409);
    expect(r?.message).toContain("再読み込み");
  });

  it("その他/非オブジェクトは null", () => {
    expect(describeApprovalError({ name: "ValidationException" })).toBeNull();
    expect(describeApprovalError(null)).toBeNull();
  });
});
