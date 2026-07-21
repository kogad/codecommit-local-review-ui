import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  GetCommentsForPullRequestCommand,
  PostCommentForPullRequestCommand,
  PostCommentReplyCommand,
} from "@aws-sdk/client-codecommit";
import { getComments, postComment, postReply } from "./comments";

const ccMock = mockClient(CodeCommitClient);
beforeEach(() => ccMock.reset());

describe("getComments", () => {
  it("スレッドを location 付きで返す（全件ページング）", async () => {
    ccMock
      .on(GetCommentsForPullRequestCommand)
      .resolvesOnce({
        commentsForPullRequestData: [
          {
            location: { filePath: "README.md", filePosition: 7, relativeFileVersion: "AFTER" },
            beforeCommitId: "d",
            afterCommitId: "s",
            comments: [
              {
                commentId: "c1",
                content: "hi",
                authorArn: "arn:x",
                creationDate: new Date("2026-07-13T10:00:00Z"),
              },
            ],
          },
        ],
        nextToken: "t1",
      })
      .resolvesOnce({
        commentsForPullRequestData: [{ comments: [{ commentId: "c2", content: "general" }] }],
      });

    const threads = await getComments(new CodeCommitClient({}), "repo-a", "1");

    expect(threads).toEqual([
      {
        location: { filePath: "README.md", filePosition: 7, relativeFileVersion: "AFTER" },
        beforeCommitId: "d",
        afterCommitId: "s",
        comments: [
          {
            commentId: "c1",
            content: "hi",
            authorArn: "arn:x",
            inReplyTo: undefined,
            creationDate: "2026-07-13T10:00:00.000Z",
          },
        ],
      },
      {
        location: undefined,
        beforeCommitId: undefined,
        afterCommitId: undefined,
        comments: [
          {
            commentId: "c2",
            content: "general",
            authorArn: undefined,
            inReplyTo: undefined,
            creationDate: undefined,
          },
        ],
      },
    ]);
  });
});

describe("postComment", () => {
  it("location 付きでインラインコメントを投稿する", async () => {
    ccMock.on(PostCommentForPullRequestCommand).resolves({});
    await postComment(new CodeCommitClient({}), {
      repositoryName: "repo-a",
      pullRequestId: "1",
      beforeCommitId: "d",
      afterCommitId: "s",
      content: "nice",
      location: { filePath: "README.md", filePosition: 7, relativeFileVersion: "AFTER" },
    });
    const calls = ccMock.commandCalls(PostCommentForPullRequestCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input).toMatchObject({
      pullRequestId: "1",
      repositoryName: "repo-a",
      beforeCommitId: "d",
      afterCommitId: "s",
      content: "nice",
      location: { filePath: "README.md", filePosition: 7, relativeFileVersion: "AFTER" },
    });
  });
});

describe("postReply", () => {
  it("inReplyTo で返信する", async () => {
    ccMock.on(PostCommentReplyCommand).resolves({});
    await postReply(new CodeCommitClient({}), { inReplyTo: "c1", content: "thanks" });
    const calls = ccMock.commandCalls(PostCommentReplyCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input).toMatchObject({ inReplyTo: "c1", content: "thanks" });
  });
});
