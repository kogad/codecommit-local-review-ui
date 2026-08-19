import { NewPullRequest } from "@/src/client/NewPullRequest";

export default async function NewPullRequestPage({
  params,
}: {
  params: Promise<{ repo: string }>;
}) {
  const { repo } = await params;
  return <NewPullRequest repo={repo} />;
}
