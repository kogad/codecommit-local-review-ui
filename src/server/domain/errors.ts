const AUTH_ERROR_NAMES = new Set([
  "ExpiredTokenException",
  "ExpiredToken",
  "CredentialsProviderError",
  "UnrecognizedClientException",
  "InvalidClientTokenId",
]);

export function isAuthError(err: unknown): boolean {
  if (err === null || typeof err !== "object") return false;
  const name = (err as { name?: unknown }).name;
  return typeof name === "string" && AUTH_ERROR_NAMES.has(name);
}

// 表示はクライアント側で code:"AUTH" から i18n 解決する。これは英語フォールバック。
export const AUTH_ERROR_MESSAGE =
  "Your session may have expired. Run `refresh your AWS credentials` and try again.";
