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
  // 安全な整数で、かつ本当の範囲（start<end）のみ。単一行はマーカーを持たない契約なので
  // start==end は無効。桁あふれ（Infinity）も弾く。
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || start >= end) {
    return null;
  }
  return { start, end, side: m[3] as RangeSide };
}

// マーカー行と、その直後の空行を「1 行だけ」除いた本文を返す。無効・不在なら原文のまま。
// （本文が意図的に持つ余分な空行は保持する。）
export function stripRangeMarker(content: string): string {
  if (parseRangeMarker(content) === null) return content;
  const m = MARKER_RE.exec(content);
  if (!m) return content;
  return content.slice(m[0].length).replace(/^[ \t]*\r?\n/, "");
}

// スレッドの root コメント（inReplyTo 無し）からマーカーを取り出し、CodeCommit の location
// と整合する（終端行=filePosition、side=relativeFileVersion）ときだけ返す。整合チェックで、
// 偶然マーカー様の文字列で始まる通常コメントの誤検出を防ぐ。UI 表示の単一の入口。
export function threadRangeMarker(thread: {
  location?: { filePosition: number; relativeFileVersion: "AFTER" | "BEFORE" };
  comments: { content: string; inReplyTo?: string }[];
}): RangeMarker | null {
  const loc = thread.location;
  if (!loc) return null;
  // root（inReplyTo 無し）のみをマーカー担体とする。返信の誤検出を避けるためフォールバックしない。
  const root = thread.comments.find((c) => !c.inReplyTo);
  if (!root) return null;
  const m = parseRangeMarker(root.content);
  if (!m) return null;
  const expectedSide: RangeSide = loc.relativeFileVersion === "AFTER" ? "new" : "old";
  if (m.end !== loc.filePosition || m.side !== expectedSide) return null;
  return m;
}

// スレッドの root コメント（inReplyTo 無し）の id。返信のアンカー・下書きキー・React key を
// 全ビューで一貫させるための単一ルックアップ（配列順に依存しない）。
export function rootCommentId(
  comments: { commentId?: string; inReplyTo?: string }[],
): string | undefined {
  return comments.find((c) => !c.inReplyTo)?.commentId;
}
