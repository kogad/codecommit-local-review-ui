// Git と同様のヒューリスティック: 先頭ブロックに NUL バイトがあればバイナリとみなす。
const SCAN_LIMIT = 8000;

export function isBinaryContent(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, SCAN_LIMIT);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}
