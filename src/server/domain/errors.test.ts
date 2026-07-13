import { describe, it, expect } from "vitest";
import { isAuthError, AUTH_ERROR_MESSAGE } from "./errors";

describe("isAuthError", () => {
  it("失効/認証系の例外名を true と判定する", () => {
    expect(isAuthError({ name: "ExpiredTokenException" })).toBe(true);
    expect(isAuthError({ name: "CredentialsProviderError" })).toBe(true);
    expect(isAuthError({ name: "UnrecognizedClientException" })).toBe(true);
    expect(isAuthError({ name: "InvalidClientTokenId" })).toBe(true);
  });

  it("無関係な例外は false", () => {
    expect(isAuthError({ name: "ValidationException" })).toBe(false);
    expect(isAuthError(new Error("boom"))).toBe(false);
  });

  it("null / 非オブジェクトは false", () => {
    expect(isAuthError(null)).toBe(false);
    expect(isAuthError("x")).toBe(false);
    expect(isAuthError(undefined)).toBe(false);
  });

  it("メッセージに再ログイン案内を含む", () => {
    expect(AUTH_ERROR_MESSAGE).toContain("refresh your AWS credentials");
  });
});
