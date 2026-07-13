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
