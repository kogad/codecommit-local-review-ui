import type { MessageKey, TFunc } from "./messages";

// API のエラー。サーバーが返す `code` を保持し、UI 側でロケールに応じて翻訳する。
export class ApiError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, opts?: { code?: string; status?: number }) {
    super(message);
    this.name = "ApiError";
    this.code = opts?.code;
    this.status = opts?.status;
  }
}

export const KNOWN_CODES = new Set([
  "AUTH",
  "SELF_APPROVAL",
  "STALE_REVISION",
  "VALIDATION",
  "INTERNAL",
  "MERGE_UNAPPROVED",
  "STALE_SOURCE",
  "PR_CLOSED",
  "MERGE_CONFLICT",
]);

// エラーを表示用の文言に変換する。既知の code はロケール辞書、なければ status か素の message。
export function apiErrorMessage(err: unknown, t: TFunc): string {
  if (err instanceof ApiError) {
    if (err.code && KNOWN_CODES.has(err.code)) {
      return t(`error.${err.code.toLowerCase()}` as MessageKey);
    }
    if (err.status) return t("error.request", { status: err.status });
  }
  return err instanceof Error ? err.message : String(err);
}
