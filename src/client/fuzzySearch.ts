export type FuzzyMatch = { score: number; indices: number[] };

// fzf 風のサブシーケンス一致。クエリの各文字が対象文字列に順番通り（連続でなくてよい）に
// 含まれていればマッチ。連続一致にはボーナスを付けてスコアリングし、マッチ位置も返す。
export function fuzzyMatch(query: string, target: string): FuzzyMatch | null {
  if (query === "") return { score: 0, indices: [] };

  const q = query.toLowerCase();
  const t = target.toLowerCase();

  let qi = 0;
  let score = 0;
  let prevMatchIndex = -1;
  const indices: number[] = [];
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] !== q[qi]) continue;
    score += prevMatchIndex === ti - 1 ? 2 : 1;
    indices.push(ti);
    prevMatchIndex = ti;
    qi++;
  }

  return qi === q.length ? { score, indices } : null;
}

// マッチしない要素を除外し、スコアの高い順（＝良いマッチ順）に並べ替える。
export function fuzzySearch<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
): Array<{ item: T; indices: number[] }> {
  if (query.trim() === "") return items.map((item) => ({ item, indices: [] }));

  return items
    .map((item) => ({ item, match: fuzzyMatch(query, getText(item)) }))
    .filter((x): x is { item: T; match: FuzzyMatch } => x.match !== null)
    .sort((a, b) => b.match.score - a.match.score)
    .map((x) => ({ item: x.item, indices: x.match.indices }));
}

// ハイライト表示用に、マッチ位置ごとにテキストを連続したセグメントへ分割する。
export function highlightSegments(
  text: string,
  indices: number[],
): Array<{ text: string; matched: boolean }> {
  if (indices.length === 0) return [{ text, matched: false }];

  const indexSet = new Set(indices);
  const segments: Array<{ text: string; matched: boolean }> = [];
  let current = "";
  let currentMatched = false;
  for (let i = 0; i < text.length; i++) {
    const matched = indexSet.has(i);
    if (current !== "" && matched !== currentMatched) {
      segments.push({ text: current, matched: currentMatched });
      current = "";
    }
    current += text[i];
    currentMatched = matched;
  }
  if (current !== "") segments.push({ text: current, matched: currentMatched });
  return segments;
}
