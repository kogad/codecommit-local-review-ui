import { describe, it, expect } from "vitest";
import { getCodeCommitClient, resetCodeCommitClient } from "./client";

describe("getCodeCommitClient", () => {
  it("通常はメモ化された同一インスタンスを返す", () => {
    const a = getCodeCommitClient();
    const b = getCodeCommitClient();
    expect(a).toBe(b);
  });

  it("reset 後は新しいインスタンスを作る（認証失効からの自動回復用）", () => {
    const a = getCodeCommitClient();
    resetCodeCommitClient();
    const b = getCodeCommitClient();
    expect(b).not.toBe(a);
  });
});
