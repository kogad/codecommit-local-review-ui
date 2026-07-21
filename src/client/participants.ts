import type { CommentThread } from "../shared/types";

// サイドバーの Participants 表示用に、コメント作者の短縮名（ARN 末尾）を重複なしで集める。
export function participantNames(threads: CommentThread[]): string[] {
  const names = threads
    .flatMap((t) => t.comments.map((c) => c.authorArn?.split("/").pop()))
    .filter((n): n is string => !!n);
  return [...new Set(names)];
}
