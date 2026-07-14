// 差分カードの DOM id とファイルツリーの遷移先 fragment を一致させるための ID。
// ブラウザは href の fragment を percent-decode してから id と照合するため、
// encodeURIComponent（%2F 等）を使うと nested path で一致しない。decode しても
// 変わらない安全な文字（英数と ._-）だけのスラグにする。
export function fileAnchorId(path: string): string {
  return `file-${path.replace(/[^A-Za-z0-9._-]/g, "-")}`;
}
