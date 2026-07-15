import { Hono } from "hono";
import { getCodeCommitClient, resetCodeCommitClient } from "./codecommit/client";
import { listRepositories } from "./codecommit/repos";
import { listPullRequests, getPullRequest } from "./codecommit/pulls";
import { getPullRequestDifferences, getDifferencesBetween } from "./codecommit/differences";
import { listPrCommits } from "./codecommit/commits";
import { getFileContent } from "./codecommit/file";
import { getComments, postComment, postReply } from "./codecommit/comments";
import { getApprovalState, setApprovalState } from "./codecommit/approval";
import { getMergeOptions, mergePullRequest } from "./codecommit/merge";
import { isAuthError, AUTH_ERROR_MESSAGE } from "./domain/errors";
import { describeApprovalError } from "./domain/approval-error";
import { describeMergeError } from "./domain/merge-error";

export const app = new Hono().basePath("/api");

app.get("/repos", async (c) => {
  const repositories = await listRepositories(getCodeCommitClient());
  return c.json({ repositories });
});

app.get("/repos/:repo/pulls", async (c) => {
  const repo = c.req.param("repo");
  const statusParam = c.req.query("status") ?? "OPEN";
  if (statusParam !== "OPEN" && statusParam !== "CLOSED" && statusParam !== "ALL") {
    return c.json({ error: "status must be OPEN, CLOSED, or ALL", code: "VALIDATION" }, 400);
  }
  const status = statusParam === "ALL" ? undefined : statusParam;
  const pullRequests = await listPullRequests(getCodeCommitClient(), repo, status);
  return c.json({ pullRequests });
});

app.get("/repos/:repo/pulls/:prId", async (c) => {
  const prId = c.req.param("prId");
  const pullRequest = await getPullRequest(getCodeCommitClient(), prId);
  return c.json({ pullRequest });
});

app.get("/repos/:repo/pulls/:prId/commits", async (c) => {
  const prId = c.req.param("prId");
  const commits = await listPrCommits(getCodeCommitClient(), c.req.param("repo"), prId);
  return c.json({ commits });
});

app.get("/repos/:repo/diff", async (c) => {
  const repo = c.req.param("repo");
  const before = c.req.query("before");
  const after = c.req.query("after");
  if (!after) {
    return c.json({ error: "after is required", code: "VALIDATION" }, 400);
  }
  const diff = await getDifferencesBetween(getCodeCommitClient(), repo, before, after);
  return c.json(diff);
});

app.get("/repos/:repo/pulls/:prId/differences", async (c) => {
  const repo = c.req.param("repo");
  const prId = c.req.param("prId");
  const diff = await getPullRequestDifferences(getCodeCommitClient(), repo, prId);
  return c.json(diff);
});

app.get("/repos/:repo/pulls/:prId/file", async (c) => {
  const repo = c.req.param("repo");
  const path = c.req.query("path");
  const commit = c.req.query("commit");
  if (!path || !commit) {
    return c.json({ error: "path and commit are required", code: "VALIDATION" }, 400);
  }
  const file = await getFileContent(getCodeCommitClient(), repo, commit, path);
  return c.json(file);
});

app.get("/repos/:repo/pulls/:prId/comments", async (c) => {
  const repo = c.req.param("repo");
  const prId = c.req.param("prId");
  const threads = await getComments(getCodeCommitClient(), repo, prId);
  return c.json({ threads });
});

app.post("/repos/:repo/pulls/:prId/comments", async (c) => {
  const repo = c.req.param("repo");
  const prId = c.req.param("prId");
  const body = await c.req.json();
  if (!body.content || !body.beforeCommitId || !body.afterCommitId) {
    return c.json(
      { error: "content, beforeCommitId, afterCommitId are required", code: "VALIDATION" },
      400,
    );
  }
  await postComment(getCodeCommitClient(), {
    repositoryName: repo,
    pullRequestId: prId,
    beforeCommitId: body.beforeCommitId,
    afterCommitId: body.afterCommitId,
    content: body.content,
    location: body.location,
  });
  return c.json({ ok: true }, 201);
});

app.post("/repos/:repo/pulls/:prId/comments/reply", async (c) => {
  const body = await c.req.json();
  if (!body.inReplyTo || !body.content) {
    return c.json({ error: "inReplyTo and content are required", code: "VALIDATION" }, 400);
  }
  await postReply(getCodeCommitClient(), { inReplyTo: body.inReplyTo, content: body.content });
  return c.json({ ok: true }, 201);
});

app.get("/repos/:repo/pulls/:prId/approval", async (c) => {
  const prId = c.req.param("prId");
  const info = await getApprovalState(getCodeCommitClient(), prId);
  return c.json(info);
});

app.post("/repos/:repo/pulls/:prId/approval", async (c) => {
  const prId = c.req.param("prId");
  const body = await c.req.json();
  if (body.approvalState !== "APPROVE" && body.approvalState !== "REVOKE") {
    return c.json({ error: "approvalState must be APPROVE or REVOKE", code: "VALIDATION" }, 400);
  }
  try {
    await setApprovalState(getCodeCommitClient(), prId, body.approvalState);
  } catch (err) {
    const known = describeApprovalError(err);
    if (known) return c.json({ error: known.code, code: known.code }, known.status);
    throw err;
  }
  return c.json({ ok: true });
});

app.get("/repos/:repo/pulls/:prId/merge-options", async (c) => {
  const repo = c.req.param("repo");
  const prId = c.req.param("prId");
  const pr = await getPullRequest(getCodeCommitClient(), prId);
  if (!pr.sourceReference || !pr.destinationReference) {
    return c.json({ error: "PR has no source/destination reference", code: "VALIDATION" }, 400);
  }
  const options = await getMergeOptions(
    getCodeCommitClient(),
    repo,
    pr.sourceReference,
    pr.destinationReference,
  );
  return c.json(options);
});

app.post("/repos/:repo/pulls/:prId/merge", async (c) => {
  const repo = c.req.param("repo");
  const prId = c.req.param("prId");
  const body = await c.req.json();
  const strategy = body.strategy;
  if (strategy !== "FAST_FORWARD" && strategy !== "SQUASH" && strategy !== "THREE_WAY") {
    return c.json(
      { error: "strategy must be FAST_FORWARD, SQUASH, or THREE_WAY", code: "VALIDATION" },
      400,
    );
  }
  if (!body.sourceCommitId) {
    return c.json({ error: "sourceCommitId is required", code: "VALIDATION" }, 400);
  }
  try {
    const result = await mergePullRequest(getCodeCommitClient(), {
      repositoryName: repo,
      pullRequestId: prId,
      strategy,
      sourceCommitId: body.sourceCommitId,
      commitMessage: body.commitMessage,
    });
    return c.json(result);
  } catch (err) {
    const known = describeMergeError(err);
    if (known) return c.json({ error: known.code, code: known.code }, known.status);
    throw err;
  }
});

app.onError((err, c) => {
  if (isAuthError(err)) {
    // 失効したクレデンシャルを掴んだクライアントを破棄 → 再ログイン後は再起動不要で復帰
    resetCodeCommitClient();
    return c.json({ error: AUTH_ERROR_MESSAGE, code: "AUTH" }, 401);
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal Server Error";
  return c.json({ error: message, code: "INTERNAL" }, 500);
});
