import type { RepoSummary, PullRequestSummary } from "@/src/shared/types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `リクエスト失敗 (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fetchRepos(): Promise<{ repositories: RepoSummary[] }> {
  return getJson("/api/repos");
}

export function fetchPulls(repo: string): Promise<{ pullRequests: PullRequestSummary[] }> {
  return getJson(`/api/repos/${encodeURIComponent(repo)}/pulls`);
}
