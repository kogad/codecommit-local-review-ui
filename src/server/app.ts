import { Hono } from "hono";
import { getCodeCommitClient } from "./codecommit/client";
import { listRepositories } from "./codecommit/repos";
import { listOpenPullRequests } from "./codecommit/pulls";
import { getPullRequestDifferences } from "./codecommit/differences";
import { getFileContent } from "./codecommit/file";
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

app.onError((err, c) => {
  if (isAuthError(err)) {
    return c.json({ error: AUTH_ERROR_MESSAGE, code: "AUTH" }, 401);
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal Server Error";
  return c.json({ error: message }, 500);
});
