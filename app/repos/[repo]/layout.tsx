import type { ReactNode } from "react";
import { RepoShell } from "@/src/client/RepoShell";

export default async function RepositoryLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ repo: string }>;
}) {
  const { repo } = await params;
  return <RepoShell repo={repo}>{children}</RepoShell>;
}
