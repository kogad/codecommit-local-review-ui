import { describe, it, expect } from "vitest";
import { sideToRelativeFileVersion, relativeFileVersionToSide } from "./comment-position";

describe("comment-position mapping", () => {
  it("modified(右)=AFTER, original(左)=BEFORE", () => {
    expect(sideToRelativeFileVersion("modified")).toBe("AFTER");
    expect(sideToRelativeFileVersion("original")).toBe("BEFORE");
  });

  it("AFTER=modified(右), BEFORE=original(左)", () => {
    expect(relativeFileVersionToSide("AFTER")).toBe("modified");
    expect(relativeFileVersionToSide("BEFORE")).toBe("original");
  });

  it("往復して元に戻る", () => {
    expect(relativeFileVersionToSide(sideToRelativeFileVersion("modified"))).toBe("modified");
    expect(sideToRelativeFileVersion(relativeFileVersionToSide("BEFORE"))).toBe("BEFORE");
  });
});
