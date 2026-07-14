import { describe, it, expect } from "vitest";
import { describeApprovalError } from "./approval-error";

describe("describeApprovalError", () => {
  it("自PR承認は 409 と SELF_APPROVAL", () => {
    const r = describeApprovalError({ name: "PullRequestCannotBeApprovedByAuthorException" });
    expect(r).toEqual({ status: 409, code: "SELF_APPROVAL" });
  });

  it("revision 陳腐化は 409 と STALE_REVISION", () => {
    const r = describeApprovalError({ name: "RevisionNotCurrentException" });
    expect(r).toEqual({ status: 409, code: "STALE_REVISION" });
  });

  it("その他/非オブジェクトは null", () => {
    expect(describeApprovalError({ name: "ValidationException" })).toBeNull();
    expect(describeApprovalError(null)).toBeNull();
  });
});
