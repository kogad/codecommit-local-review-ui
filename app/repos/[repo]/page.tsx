import { RepositoryCode } from "@/src/client/RepositoryCode";

export default async function RepositoryPage({ params }: { params: Promise<{ repo: string }> }) {
  const { repo } = await params;
  return <RepositoryCode repo={repo} />;
}
