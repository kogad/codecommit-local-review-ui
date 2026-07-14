import { describe, it, expect } from "vitest";
import { ApiError, apiErrorMessage, KNOWN_CODES } from "./errors";
import { messages, translate, type MessageKey } from "./messages";

const t = (key: MessageKey, params?: Record<string, string | number>) =>
  translate(messages.en, key, params);

describe("KNOWN_CODES と辞書の対応", () => {
  it("既知 code は ja/en 双方に error.<code> エントリを持つ", () => {
    for (const code of KNOWN_CODES) {
      const key = `error.${code.toLowerCase()}`;
      expect(messages.en).toHaveProperty(key);
      expect(messages.ja).toHaveProperty(key);
    }
  });
});

describe("apiErrorMessage", () => {
  it("既知 code はロケール文言に変換", () => {
    expect(apiErrorMessage(new ApiError("x", { code: "SELF_APPROVAL", status: 409 }), t)).toBe(
      messages.en["error.self_approval"],
    );
  });

  it("未知 code + status は error.request にフォールバック", () => {
    expect(apiErrorMessage(new ApiError("x", { code: "WAT", status: 500 }), t)).toBe(
      "Request failed (500)",
    );
  });

  it("ApiError でなければ message をそのまま", () => {
    expect(apiErrorMessage(new Error("boom"), t)).toBe("boom");
  });
});
