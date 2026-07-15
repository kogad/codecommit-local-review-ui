import { describe, it, expect, beforeEach } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CodeCommitClient,
  ListRepositoriesCommand,
  GetRepositoryCommand,
  ListPullRequestsCommand,
  GetPullRequestCommand,
  GetDifferencesCommand,
  GetFileCommand,
  GetCommitCommand,
  GetCommentsForPullRequestCommand,
  PostCommentForPullRequestCommand,
  PostCommentReplyCommand,
  GetPullRequestApprovalStatesCommand,
  UpdatePullRequestApprovalStateCommand,
  GetMergeOptionsCommand,
  MergePullRequestByFastForwardCommand,
  MergePullRequestBySquashCommand,
} from "@aws-sdk/client-codecommit";
import { app } from "./app";
import { AUTH_ERROR_MESSAGE } from "./domain/errors";

const ccMock = mockClient(CodeCommitClient);

beforeEach(() => ccMock.reset());

describe("GET /api/repos", () => {
  it("リポジトリ一覧を JSON で返す", async () => {
    ccMock.on(ListRepositoriesCommand).resolves({ repositories: [{ repositoryName: "repo-a" }] });
    ccMock.on(GetRepositoryCommand).resolves({ repositoryMetadata: { defaultBranch: "main" } });

    const res = await app.request("/api/repos");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.repositories[0].repositoryName).toBe("repo-a");
  });

  it("認証失効エラーは 401 と code:AUTH を返す", async () => {
    const err = new Error("token expired");
    err.name = "ExpiredTokenException";
    ccMock.on(ListRepositoriesCommand).rejects(err);

    const res = await app.request("/api/repos");

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe("AUTH");
    expect(body.error).toBe(AUTH_ERROR_MESSAGE);
  });

  it("認証以外のエラーは 500 とエラーメッセージを返す", async () => {
    const err = new Error("something broke");
    err.name = "ValidationException";
    ccMock.on(ListRepositoriesCommand).rejects(err);

    const res = await app.request("/api/repos");

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("something broke");
  });
});

describe("GET /api/repos/:repo/pulls", () => {
  it("PR一覧を JSON で返す", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: ["1"] });
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { pullRequestId: "1", title: "t" } });

    const res = await app.request("/api/repos/repo-a/pulls");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.pullRequests[0].pullRequestId).toBe("1");
    expect(
      ccMock.commandCalls(ListPullRequestsCommand, {
        repositoryName: "repo-a",
        pullRequestStatus: "OPEN",
      }),
    ).toHaveLength(1);
  });

  it("status=CLOSED は pullRequestStatus:CLOSED で問い合わせる", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: [] });
    const res = await app.request("/api/repos/repo-a/pulls?status=CLOSED");
    expect(res.status).toBe(200);
    const input = ccMock.commandCalls(ListPullRequestsCommand)[0].args[0].input;
    expect(input.pullRequestStatus).toBe("CLOSED");
  });

  it("status=ALL は pullRequestStatus を送らない", async () => {
    ccMock.on(ListPullRequestsCommand).resolves({ pullRequestIds: [] });
    const res = await app.request("/api/repos/repo-a/pulls?status=ALL");
    expect(res.status).toBe(200);
    const input = ccMock.commandCalls(ListPullRequestsCommand)[0].args[0].input;
    expect(input.pullRequestStatus).toBeUndefined();
  });

  it("不正な status は 400 VALIDATION", async () => {
    const res = await app.request("/api/repos/repo-a/pulls?status=BOGUS");
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION");
  });
});

describe("GET /api/repos/:repo/pulls/:prId", () => {
  it("PR 詳細を JSON で返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: { pullRequestId: "1", title: "Fix bug", pullRequestStatus: "OPEN" },
    });

    const res = await app.request("/api/repos/repo-a/pulls/1");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.pullRequest.title).toBe("Fix bug");
  });
});

describe("GET /api/repos/:repo/pulls/:prId/differences", () => {
  it("commit 対と変更ファイル一覧を返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: { pullRequestTargets: [{ destinationCommit: "d", sourceCommit: "s" }] },
    });
    ccMock.on(GetDifferencesCommand).resolves({
      differences: [
        {
          beforeBlob: { blobId: "b", path: "README.md" },
          afterBlob: { blobId: "a", path: "README.md" },
          changeType: "M",
        },
      ],
    });

    const res = await app.request("/api/repos/repo-a/pulls/1/differences");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.beforeCommit).toBe("d");
    expect(body.afterCommit).toBe("s");
    expect(body.files[0].path).toBe("README.md");
  });
});

describe("GET /api/repos/:repo/pulls/:prId/file", () => {
  it("path と commit を指定してテキスト内容を返す", async () => {
    ccMock.on(GetFileCommand).resolves({
      fileContent: new TextEncoder().encode("hi\n"),
    });

    const res = await app.request("/api/repos/repo-a/pulls/1/file?path=README.md&commit=s");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ kind: "text", path: "README.md", content: "hi\n" });
  });

  it("path か commit が無ければ 400", async () => {
    const res = await app.request("/api/repos/repo-a/pulls/1/file?path=README.md");
    expect(res.status).toBe(400);
  });
});

describe("comments routes", () => {
  it("GET は threads を返す", async () => {
    ccMock.on(GetCommentsForPullRequestCommand).resolves({
      commentsForPullRequestData: [{ comments: [{ commentId: "c1", content: "hi" }] }],
    });
    const res = await app.request("/api/repos/repo-a/pulls/1/comments");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.threads[0].comments[0].content).toBe("hi");
  });

  it("POST はインラインコメントを投稿し 201", async () => {
    ccMock.on(PostCommentForPullRequestCommand).resolves({});
    const res = await app.request("/api/repos/repo-a/pulls/1/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        content: "x",
        beforeCommitId: "d",
        afterCommitId: "s",
        location: { filePath: "README.md", filePosition: 7, relativeFileVersion: "AFTER" },
      }),
    });
    expect(res.status).toBe(201);
  });

  it("POST /reply は返信し 201", async () => {
    ccMock.on(PostCommentReplyCommand).resolves({});
    const res = await app.request("/api/repos/repo-a/pulls/1/comments/reply", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ inReplyTo: "c1", content: "y" }),
    });
    expect(res.status).toBe(201);
  });

  it("POST は content 欠落で 400", async () => {
    const res = await app.request("/api/repos/repo-a/pulls/1/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ beforeCommitId: "d", afterCommitId: "s" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("approval routes", () => {
  it("GET は承認状態を返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { revisionId: "r" } });
    ccMock.on(GetPullRequestApprovalStatesCommand).resolves({ approvals: [] });
    const res = await app.request("/api/repos/repo-a/pulls/1/approval");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.revisionId).toBe("r");
    expect(body.approvals).toEqual([]);
  });

  it("POST APPROVE は 200", async () => {
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { revisionId: "r" } });
    ccMock.on(UpdatePullRequestApprovalStateCommand).resolves({});
    const res = await app.request("/api/repos/repo-a/pulls/1/approval", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approvalState: "APPROVE" }),
    });
    expect(res.status).toBe(200);
  });

  it("自PR承認エラーは 409 と案内", async () => {
    ccMock.on(GetPullRequestCommand).resolves({ pullRequest: { revisionId: "r" } });
    const err = new Error("author");
    err.name = "PullRequestCannotBeApprovedByAuthorException";
    ccMock.on(UpdatePullRequestApprovalStateCommand).rejects(err);
    const res = await app.request("/api/repos/repo-a/pulls/1/approval", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approvalState: "APPROVE" }),
    });
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe("SELF_APPROVAL");
  });

  it("不正な approvalState は 400", async () => {
    const res = await app.request("/api/repos/repo-a/pulls/1/approval", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approvalState: "MAYBE" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("commit-level diff routes", () => {
  it("GET /pulls/:prId/commits は PR のコミット一覧を返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: { pullRequestTargets: [{ sourceCommit: "c1", mergeBase: "base" }] },
    });
    ccMock.on(GetCommitCommand, { commitId: "c1" }).resolves({
      commit: { parents: ["base"], message: "feat: x" },
    });

    const res = await app.request("/api/repos/repo-a/pulls/1/commits");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.commits).toEqual([
      {
        commitId: "c1",
        message: "feat: x",
        authorName: undefined,
        date: undefined,
        parentId: "base",
      },
    ]);
  });

  it("GET /repos/:repo/diff は任意コミット対の差分を返す", async () => {
    ccMock.on(GetDifferencesCommand).resolves({
      differences: [{ afterBlob: { path: "a.go" }, changeType: "A" }],
    });

    const res = await app.request("/api/repos/repo-a/diff?before=p1&after=c1");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.afterCommit).toBe("c1");
    expect(body.files[0].path).toBe("a.go");
  });

  it("GET /repos/:repo/diff は after 欠落で 400", async () => {
    const res = await app.request("/api/repos/repo-a/diff?before=p1");
    expect(res.status).toBe(400);
  });
});

describe("merge routes", () => {
  it("GET merge-options は利用可能な戦略を返す", async () => {
    ccMock.on(GetPullRequestCommand).resolves({
      pullRequest: {
        pullRequestId: "1",
        title: "t",
        pullRequestTargets: [{ sourceReference: "feature", destinationReference: "main" }],
      },
    });
    ccMock.on(GetMergeOptionsCommand).resolves({
      mergeOptions: ["FAST_FORWARD_MERGE", "SQUASH_MERGE"],
      sourceCommitId: "src1",
      destinationCommitId: "dst1",
    });
    const res = await app.request("/api/repos/repo-a/pulls/1/merge-options");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.strategies).toEqual(["FAST_FORWARD", "SQUASH"]);
    expect(body.sourceCommitId).toBe("src1");
  });

  it("POST merge の不正な strategy は 400 VALIDATION", async () => {
    const res = await app.request("/api/repos/repo-a/pulls/1/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ strategy: "NOPE", sourceCommitId: "src1" }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION");
  });

  it("POST merge の sourceCommitId 欠落は 400 VALIDATION", async () => {
    const res = await app.request("/api/repos/repo-a/pulls/1/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ strategy: "FAST_FORWARD" }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION");
  });

  it("POST merge 成功で isMerged を返す", async () => {
    ccMock.on(MergePullRequestByFastForwardCommand).resolves({
      pullRequest: {
        pullRequestStatus: "CLOSED",
        pullRequestTargets: [{ mergeMetadata: { isMerged: true } }],
      },
    });
    const res = await app.request("/api/repos/repo-a/pulls/1/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ strategy: "FAST_FORWARD", sourceCommitId: "src1" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isMerged).toBe(true);
  });

  it("POST merge の既知例外は code にマップ（競合→409 MERGE_CONFLICT）", async () => {
    const err = new Error("manual merge required");
    err.name = "ManualMergeRequiredException";
    ccMock.on(MergePullRequestByFastForwardCommand).rejects(err);
    const res = await app.request("/api/repos/repo-a/pulls/1/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ strategy: "FAST_FORWARD", sourceCommitId: "src1" }),
    });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("MERGE_CONFLICT");
  });

  it("POST merge のコミットメッセージ長超過は 400 VALIDATION", async () => {
    const err = new Error("too long");
    err.name = "CommitMessageLengthExceededException";
    ccMock.on(MergePullRequestBySquashCommand).rejects(err);
    const res = await app.request("/api/repos/repo-a/pulls/1/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ strategy: "SQUASH", sourceCommitId: "src1", commitMessage: "x" }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION");
  });
});
