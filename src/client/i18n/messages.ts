export type Locale = "ja" | "en";

// en を基準の形とし、ja も同じキーを持つことを型で強制する。
const en = {
  "lang.ja": "日本語",
  "lang.en": "English",

  "common.loading": "Loading…",
  "common.errorWith": "Error: {msg}",

  "repos.title": "Repositories",
  "repos.empty": "No repositories.",
  "repos.searchPlaceholder": "Search repositories",
  "repos.noMatches": "No repositories match your search.",

  "pulls.back": "← Repositories",
  "pulls.title": "Pull requests in {repo}",
  "pulls.empty": "No pull requests match this filter.",
  "pulls.filter.open": "Open",
  "pulls.filter.closed": "Closed",
  "pulls.filter.all": "All",
  "pulls.status.open": "Open",
  "pulls.status.merged": "Merged",
  "pulls.status.closed": "Closed",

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

  "tab.nav": "Pull request sections",
  "tab.conversation": "Conversation",
  "tab.commits": "Commits",
  "tab.files": "Files changed",
  "commits.backToList": "← All commits",
  "commits.empty": "No commits.",
  "commits.on": "Commits on {date}",
  "commits.committed": "{author} committed",
  "commits.notFound": "That commit was not found. It may belong to a different revision.",

  "approval.label": "Approval:",
  "approval.loadError": "Failed to load approval state: {msg}",
  "approval.none": "No approvers",
  "approval.approvers": "Approvers: {names}",
  "approval.approve": "Approve",
  "approval.revoke": "Revoke",

  "merge.title": "Merge",
  "merge.strategy": "Strategy",
  "merge.ff": "Fast-forward",
  "merge.squash": "Squash",
  "merge.threeway": "Three-way",
  "merge.commitMessage": "Commit message",
  "merge.button": "Merge pull request",
  "merge.merged": "This pull request has been merged.",
  "merge.closedUnmerged": "This pull request is closed (not merged).",
  "merge.conflict": "Cannot merge automatically due to conflicts. Resolve them locally.",

  "comment.at": "Comment on {path} : {version} line {line}",
  "comment.atRange": "Comment on {path} : {version} lines {start}–{end}",
  "comment.cancel": "Cancel",
  "comment.submit": "Comment",
  "comment.reply": "Reply",

  "conversation.title": "Conversation (whole PR)",
  "conversation.empty": "No comments yet.",
  "conversation.placeholder": "Comment on the whole pull request",
  "conversation.located": "Review comments (on code)",
  "conv.commented.with": "commented on {date}",
  "conv.commented.plain": "commented",
  "conv.noDescription": "No description provided.",
  "conv.opened.with": "opened this pull request on {date}",
  "conv.opened.plain": "opened this pull request",
  "conv.onLines": "Comment on lines {range} ({side})",
  "sidebar.reviewers": "Reviewers",
  "sidebar.participants": "{n} participants",

  "snippet.show": "Show code",
  "snippet.hide": "Hide code",
  "snippet.unavailable": "Code preview unavailable.",
  "snippet.outOfRange": "Referenced lines are outside the current file.",
  "snippet.more": "…and {n} more line(s)",

  "error.auth": "Your AWS session may have expired. Refresh your credentials and try again.",
  "error.self_approval": "You cannot approve a pull request that you created.",
  "error.stale_revision": "The pull request has changed. Reload and try again.",
  "error.validation": "The request is invalid.",
  "error.internal": "A server error occurred.",
  "error.merge_unapproved": "Approval rules are not satisfied for this pull request.",
  "error.stale_source": "The pull request has changed. Reload and try again.",
  "error.pr_closed": "This pull request is already closed.",
  "error.merge_conflict": "The pull request has conflicts and cannot be merged automatically.",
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
  "repos.searchPlaceholder": "リポジトリを検索",
  "repos.noMatches": "条件に一致するリポジトリがありません。",

  "pulls.back": "← リポジトリ一覧",
  "pulls.title": "{repo} の Pull Requests",
  "pulls.empty": "この条件に合う PR はありません。",
  "pulls.filter.open": "オープン",
  "pulls.filter.closed": "クローズ",
  "pulls.filter.all": "すべて",
  "pulls.status.open": "オープン",
  "pulls.status.merged": "マージ済み",
  "pulls.status.closed": "クローズ",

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

  "tab.nav": "プルリクエストのセクション",
  "tab.conversation": "会話",
  "tab.commits": "コミット",
  "tab.files": "変更ファイル",
  "commits.backToList": "← コミット一覧へ",
  "commits.empty": "コミットはありません。",
  "commits.on": "{date} のコミット",
  "commits.committed": "{author} がコミット",
  "commits.notFound": "そのコミットは見つかりませんでした。別リビジョンの可能性があります。",

  "approval.label": "承認:",
  "approval.loadError": "承認状態の取得に失敗しました: {msg}",
  "approval.none": "承認者なし",
  "approval.approvers": "承認者: {names}",
  "approval.approve": "承認",
  "approval.revoke": "取り消し",

  "merge.title": "マージ",
  "merge.strategy": "マージ戦略",
  "merge.ff": "Fast-forward",
  "merge.squash": "Squash",
  "merge.threeway": "Three-way",
  "merge.commitMessage": "コミットメッセージ",
  "merge.button": "プルリクエストをマージ",
  "merge.merged": "この PR はマージ済みです。",
  "merge.closedUnmerged": "この PR はクローズ済みです（マージされていません）。",
  "merge.conflict": "競合のため自動マージできません。ローカルで解決してください。",

  "comment.at": "{path} : {version} {line}行目にコメント",
  "comment.atRange": "{path} : {version} {start}〜{end}行目にコメント",
  "comment.cancel": "キャンセル",
  "comment.submit": "コメント",
  "comment.reply": "返信",

  "conversation.title": "会話（PR全体）",
  "conversation.empty": "まだコメントはありません。",
  "conversation.placeholder": "PR全体へのコメント",
  "conversation.located": "コードへのレビューコメント",
  "conv.commented.with": "が {date} にコメント",
  "conv.commented.plain": "がコメント",
  "conv.noDescription": "説明はありません。",
  "conv.opened.with": "が {date} にこのプルリクエストを作成",
  "conv.opened.plain": "がこのプルリクエストを作成",
  "conv.onLines": "{range}（{side}）へのコメント",
  "sidebar.reviewers": "レビュアー",
  "sidebar.participants": "参加者 {n} 人",

  "snippet.show": "コードを表示",
  "snippet.hide": "コードを隠す",
  "snippet.unavailable": "コードのプレビューを表示できません。",
  "snippet.outOfRange": "参照行が現在のファイル範囲外です。",
  "snippet.more": "…ほか {n} 行",

  "error.auth":
    "AWS の認証セッションが失効している可能性があります。認証情報を更新してから再度お試しください。",
  "error.self_approval": "自分が作成した PR は承認できません。",
  "error.stale_revision": "PR が更新されています。再読み込みしてから操作してください。",
  "error.validation": "リクエストが不正です。",
  "error.internal": "サーバーエラーが発生しました。",
  "error.merge_unapproved": "この PR の承認ルールが満たされていません。",
  "error.stale_source": "PR が更新されています。再読み込みして再試行してください。",
  "error.pr_closed": "この PR はすでにクローズされています。",
  "error.merge_conflict": "この PR は競合があり自動マージできません。",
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
