import {
  CodeCommitClient,
  GetCommentsForPullRequestCommand,
  PostCommentForPullRequestCommand,
  PostCommentReplyCommand,
} from "@aws-sdk/client-codecommit";
import type { CommentThread, CommentLocation, RelativeFileVersion } from "../../shared/types";
import { paginate } from "./pagination";

type RawThread = {
  location?: { filePath?: string; filePosition?: number; relativeFileVersion?: string };
  beforeCommitId?: string;
  afterCommitId?: string;
  comments?: {
    commentId?: string;
    content?: string;
    authorArn?: string;
    inReplyTo?: string;
    creationDate?: Date;
  }[];
};

export async function getComments(
  client: CodeCommitClient,
  repositoryName: string,
  pullRequestId: string,
): Promise<CommentThread[]> {
  const raw = await paginate<RawThread, string>(async (token) => {
    const res = await client.send(
      new GetCommentsForPullRequestCommand({ pullRequestId, nextToken: token }),
    );
    return { items: res.commentsForPullRequestData ?? [], nextToken: res.nextToken };
  });

  return raw.map((t) => ({
    location:
      t.location && t.location.filePath && typeof t.location.filePosition === "number"
        ? ({
            filePath: t.location.filePath,
            filePosition: t.location.filePosition,
            relativeFileVersion: (t.location.relativeFileVersion ?? "AFTER") as RelativeFileVersion,
          } satisfies CommentLocation)
        : undefined,
    beforeCommitId: t.beforeCommitId,
    afterCommitId: t.afterCommitId,
    comments: (t.comments ?? []).map((c) => ({
      commentId: c.commentId ?? "",
      content: c.content ?? "",
      authorArn: c.authorArn,
      inReplyTo: c.inReplyTo,
      creationDate: c.creationDate?.toISOString(),
    })),
  }));
}

export async function postComment(
  client: CodeCommitClient,
  params: {
    repositoryName: string;
    pullRequestId: string;
    beforeCommitId: string;
    afterCommitId: string;
    content: string;
    location?: CommentLocation;
  },
): Promise<void> {
  await client.send(
    new PostCommentForPullRequestCommand({
      pullRequestId: params.pullRequestId,
      repositoryName: params.repositoryName,
      beforeCommitId: params.beforeCommitId,
      afterCommitId: params.afterCommitId,
      content: params.content,
      location: params.location,
    }),
  );
}

export async function postReply(
  client: CodeCommitClient,
  params: { inReplyTo: string; content: string },
): Promise<void> {
  await client.send(
    new PostCommentReplyCommand({ inReplyTo: params.inReplyTo, content: params.content }),
  );
}
