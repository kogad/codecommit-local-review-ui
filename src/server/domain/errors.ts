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

export const AUTH_ERROR_MESSAGE =
  "認証セッションが失効している可能性があります。`refresh your AWS credentials` を再実行してから再度お試しください。";
