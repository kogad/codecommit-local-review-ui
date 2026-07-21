// PR 詳細画面のタブ状態を URL クエリ (?tab=) と対応づける純粋ロジック。
// React/window 非依存（node でテストする）。

export type Tab = "conversation" | "commits" | "files";

export const TABS: Tab[] = ["conversation", "commits", "files"];

export const DEFAULT_TAB: Tab = "conversation";

// ?tab= の値を安全に Tab へ。未指定・不正値は既定タブへフォールバックする。
export function parseTab(value: string | null | undefined): Tab {
  return TABS.includes(value as Tab) ? (value as Tab) : DEFAULT_TAB;
}
