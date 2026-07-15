import type {
  RepoSummary,
  PullRequestSummary,
  PrDifferences,
  FileContent,
  CommentThread,
  CommentLocation,
  ApprovalInfo,
  ApprovalStateValue,
  PrCommit,
  MergeOptionsInfo,
  MergeStrategy,
} from "@/src/shared/types";
import { ApiError } from "./i18n/errors";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new ApiError(body.error ?? `Request failed (${res.status})`, {
      code: body.code,
      status: res.status,
    });
  }
  return res.json() as Promise<T>;
}

export function fetchRepos(): Promise<{ repositories: RepoSummary[] }> {
  return getJson("/api/repos");
}

export function fetchPulls(
  repo: string,
  status?: "OPEN" | "CLOSED" | "ALL",
): Promise<{ pullRequests: PullRequestSummary[] }> {
  const qs = status ? `?status=${status}` : "";
  return getJson(`/api/repos/${encodeURIComponent(repo)}/pulls${qs}`);
}

export function fetchPull(
  repo: string,
  prId: string,
): Promise<{ pullRequest: PullRequestSummary }> {
  return getJson(`/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}`);
}

export function fetchDifferences(repo: string, prId: string): Promise<PrDifferences> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/differences`,
  );
}

export function fetchFile(
  repo: string,
  prId: string,
  path: string,
  commit: string,
): Promise<FileContent> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/file` +
      `?path=${encodeURIComponent(path)}&commit=${encodeURIComponent(commit)}`,
  );
}

export function fetchComments(repo: string, prId: string): Promise<{ threads: CommentThread[] }> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/comments`,
  );
}

async function postJson(url: string, payload: unknown): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new ApiError(body.error ?? `Request failed (${res.status})`, {
      code: body.code,
      status: res.status,
    });
  }
}

export function postComment(
  repo: string,
  prId: string,
  payload: {
    content: string;
    beforeCommitId: string;
    afterCommitId: string;
    location?: CommentLocation;
  },
): Promise<void> {
  return postJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/comments`,
    payload,
  );
}

export function postReply(
  repo: string,
  prId: string,
  payload: { inReplyTo: string; content: string },
): Promise<void> {
  return postJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/comments/reply`,
    payload,
  );
}

export function fetchPrCommits(repo: string, prId: string): Promise<{ commits: PrCommit[] }> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/commits`,
  );
}

export function fetchDiffBetween(
  repo: string,
  before: string | undefined,
  after: string,
): Promise<PrDifferences> {
  const params = new URLSearchParams({ after });
  if (before) params.set("before", before);
  return getJson(`/api/repos/${encodeURIComponent(repo)}/diff?${params.toString()}`);
}

export function fetchApproval(repo: string, prId: string): Promise<ApprovalInfo> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/approval`,
  );
}

export function setApproval(
  repo: string,
  prId: string,
  approvalState: ApprovalStateValue,
): Promise<void> {
  return postJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/approval`,
    { approvalState },
  );
}

export function fetchMergeOptions(repo: string, prId: string): Promise<MergeOptionsInfo> {
  return getJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/merge-options`,
  );
}

export function mergePr(
  repo: string,
  prId: string,
  payload: { strategy: MergeStrategy; sourceCommitId: string; commitMessage?: string },
): Promise<void> {
  // 成功後は ["pull"] 等を invalidate して状態を取り直す（setApproval と同様に本文は使わない）。
  return postJson(
    `/api/repos/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(prId)}/merge`,
    payload,
  );
}
