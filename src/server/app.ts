import { Hono } from "hono";
import { getCodeCommitClient } from "./codecommit/client";
import { listRepositories } from "./codecommit/repos";
import { listOpenPullRequests } from "./codecommit/pulls";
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

app.onError((err, c) => {
  if (isAuthError(err)) {
    return c.json({ error: AUTH_ERROR_MESSAGE, code: "AUTH" }, 401);
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal Server Error";
  return c.json({ error: message }, 500);
});
