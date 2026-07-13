import { Hono } from "hono";
import { getCodeCommitClient } from "./codecommit/client";
import { listRepositories } from "./codecommit/repos";
import { listOpenPullRequests } from "./codecommit/pulls";
import { getPullRequestDifferences } from "./codecommit/differences";
import { getFileContent } from "./codecommit/file";
import { getComments, postComment, postReply } from "./codecommit/comments";
import { isAuthError, AUTH_ERROR_MESSAGE } from "./domain/errors";

export const app = new Hono().basePath("/api");

app.get("/repos", async (c) => {
  const repositories = await listRepositories(getCodeCommitClient());
  return c.json({ repositories });
});

app.get("/repos/:repo/pulls", async (c) => {
  const repo = c.req.param("repo");
  const pullRequests = await listOpenPullRequests(getCodeCommitClient(), repo);
  return c.json({ pullRequests });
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
    return c.json({ error: "path と commit は必須です" }, 400);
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
    return c.json({ error: "content, beforeCommitId, afterCommitId は必須です" }, 400);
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
    return c.json({ error: "inReplyTo, content は必須です" }, 400);
  }
  await postReply(getCodeCommitClient(), { inReplyTo: body.inReplyTo, content: body.content });
  return c.json({ ok: true }, 201);
});

app.onError((err, c) => {
  if (isAuthError(err)) {
    return c.json({ error: AUTH_ERROR_MESSAGE, code: "AUTH" }, 401);
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal Server Error";
  return c.json({ error: message }, 500);
});
