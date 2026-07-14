export type Locale = "ja" | "en";

// en を基準の形とし、ja も同じキーを持つことを型で強制する。
const en = {
  "lang.ja": "日本語",
  "lang.en": "English",

  "common.loading": "Loading…",
  "common.errorWith": "Error: {msg}",

  "repos.title": "Repositories",
  "repos.empty": "No repositories.",

  "pulls.back": "← Repositories",
  "pulls.title": "Pull requests in {repo}",
  "pulls.empty": "No open pull requests.",

  "pr.back": "← Pull requests",
  "pr.filesLoading": "Loading changed files…",
  "pr.commentsError": "Failed to load comments: {msg}",
  "pr.changedFiles": "Changed files ({n})",
  "pr.noChangedFiles": "No changed files.",
  "pr.mergePrefix": "{author} wants to merge",
  "pr.mergeSuffix": "",

  "diff.overall": "Overall diff",
  "diff.byCommit": "By commit",
  "diff.commitsCount": "{n} commits",
  "diff.older": "Older commit",
  "diff.newer": "Newer commit",
  "diff.unified": "Unified",
  "diff.split": "Split",
  "diff.collapseAll": "Collapse all",
  "diff.expandAll": "Expand all",
  "diff.commitReadonly": "Comments are disabled in the by-commit view",
  "diff.fileLoading": "Loading file…",
  "diff.binaryNote": "Binary file — diff not shown (changed).",
  "diff.tooLargeNote": "File too large (>6 MiB) — diff not shown (changed).",

  "approval.label": "Approval:",
  "approval.loadError": "Failed to load approval state: {msg}",
  "approval.none": "No approvers",
  "approval.approvers": "Approvers: {names}",
  "approval.approve": "Approve",
  "approval.revoke": "Revoke",

  "comment.at": "Comment on {path} : {version} line {line}",
  "comment.cancel": "Cancel",
  "comment.submit": "Comment",
  "comment.reply": "Reply",

  "conversation.title": "Conversation (whole PR)",
  "conversation.empty": "No PR-wide comments yet.",
  "conversation.placeholder": "Comment on the whole pull request",
  "conversation.orphan": "Other comments (files not in the current diff)",

  "error.auth": "Your session may have expired. Run `refresh your AWS credentials` and try again.",
  "error.self_approval": "You cannot approve a pull request that you created.",
  "error.stale_revision": "The pull request has changed. Reload and try again.",
  "error.validation": "The request is invalid.",
  "error.internal": "A server error occurred.",
  "error.request": "Request failed ({status})",
} as const;

export type MessageKey = keyof typeof en;
type Dict = Record<MessageKey, string>;

const ja: Dict = {
  "lang.ja": "日本語",
  "lang.en": "English",

  "common.loading": "読み込み中…",
  "common.errorWith": "エラー: {msg}",

  "repos.title": "リポジトリ",
  "repos.empty": "リポジトリはありません。",

  "pulls.back": "← リポジトリ一覧",
  "pulls.title": "{repo} の Pull Requests",
  "pulls.empty": "OPEN な PR はありません。",

  "pr.back": "← Pull Requests",
  "pr.filesLoading": "変更ファイルを読み込み中…",
  "pr.commentsError": "コメントの取得に失敗しました: {msg}",
  "pr.changedFiles": "変更ファイル ({n})",
  "pr.noChangedFiles": "変更ファイルはありません。",
  "pr.mergePrefix": "{author} が",
  "pr.mergeSuffix": "へのマージを希望しています",

  "diff.overall": "全体差分",
  "diff.byCommit": "コミット単位",
  "diff.commitsCount": "{n} commits",
  "diff.older": "1つ古いコミットへ",
  "diff.newer": "1つ新しいコミットへ",
  "diff.unified": "Unified",
  "diff.split": "Split",
  "diff.collapseAll": "すべて折りたたむ",
  "diff.expandAll": "すべて展開",
  "diff.commitReadonly": "コミット単位の表示中はコメントできません",
  "diff.fileLoading": "ファイルを読み込み中…",
  "diff.binaryNote": "バイナリファイルのため差分は表示しません（変更あり）。",
  "diff.tooLargeNote": "大きすぎるファイル（6MiB超）のため差分は表示しません（変更あり）。",

  "approval.label": "承認:",
  "approval.loadError": "承認状態の取得に失敗しました: {msg}",
  "approval.none": "承認者なし",
  "approval.approvers": "承認者: {names}",
  "approval.approve": "承認",
  "approval.revoke": "取り消し",

  "comment.at": "{path} : {version} {line}行目にコメント",
  "comment.cancel": "キャンセル",
  "comment.submit": "コメント",
  "comment.reply": "返信",

  "conversation.title": "会話（PR全体）",
  "conversation.empty": "まだ全体コメントはありません。",
  "conversation.placeholder": "PR全体へのコメント",
  "conversation.orphan": "その他のコメント（現在の差分にないファイル）",

  "error.auth":
    "認証セッションが失効している可能性があります。`refresh your AWS credentials` を再実行してから再度お試しください。",
  "error.self_approval": "自分が作成した PR は承認できません。",
  "error.stale_revision": "PR が更新されています。再読み込みしてから操作してください。",
  "error.validation": "リクエストが不正です。",
  "error.internal": "サーバーエラーが発生しました。",
  "error.request": "リクエスト失敗 ({status})",
};

export const messages: Record<Locale, Dict> = { ja, en };

export type Params = Record<string, string | number>;
export type TFunc = (key: MessageKey, params?: Params) => string;

export function translate(dict: Dict, key: MessageKey, params?: Params): string {
  const template: string = dict[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    name in params ? String(params[name]) : `{${name}}`,
  );
}

export function detectLocale(nav: string | undefined): Locale {
  return nav?.toLowerCase().startsWith("ja") ? "ja" : "en";
}
