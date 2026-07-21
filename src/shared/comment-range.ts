// 複数行コメントの「行範囲」を、コメント本文の先頭マーカーとして表現する純粋ロジック。
// CodeCommit は 1 コメント=1 行しか保存できないため、範囲は本文テキストにしか残せない。
// マーカーは全ツール共通の固定書式（多言語化しない）。React/window 非依存。

export type RangeSide = "new" | "old";
export type RangeMarker = { start: number; end: number; side: RangeSide };

// 本文「1 行目」に完全一致するマーカー。先頭空白 / CRLF を許容し、入力側のダッシュは
// ハイフン・en-dash・em-dash いずれも許容する（出力は常に en-dash）。人間が偶然書きにくい
// 絵文字 📌 + 引用 + 太字で、アプリ生成マーカーと通常コメントを見分けやすくする。
const MARKER_RE =
  /^[ \t]*>[ \t]*📌[ \t]*\*\*L(\d+)[ \t]*[–—-][ \t]*L(\d+)\*\*[ \t]*\((new|old)\)[ \t]*(?:\r?\n|$)/;

export function formatRangeMarker(m: RangeMarker): string {
  return `> 📌 **L${m.start}–L${m.end}** (${m.side})\n\n`;
}

// 範囲（start!=end）のときだけマーカーを前置する。単一行はそのまま返し、既存の
// 単一行コメントとバイト単位で一致させる。
export function prependRangeMarker(content: string, m: RangeMarker): string {
  return m.start === m.end ? content : formatRangeMarker(m) + content;
}

export function parseRangeMarker(content: string): RangeMarker | null {
  const m = MARKER_RE.exec(content);
  if (!m) return null;
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (!(start >= 1 && start <= end)) return null; // 逆順・0/負は無効
  return { start, end, side: m[3] as RangeSide };
}

// マーカー行（と直後の空行）を除いた本文を返す。無効・不在なら原文のまま。
export function stripRangeMarker(content: string): string {
  if (parseRangeMarker(content) === null) return content;
  const m = MARKER_RE.exec(content);
  if (!m) return content;
  return content.slice(m[0].length).replace(/^(?:\r?\n)+/, "");
}
