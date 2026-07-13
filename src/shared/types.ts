export type RepoSummary = {
  repositoryName: string;
  repositoryId?: string;
  description?: string;
  defaultBranch?: string;
};

export type PullRequestSummary = {
  pullRequestId: string;
  title: string;
  authorArn?: string;
  pullRequestStatus?: string;
  sourceReference?: string;
  destinationReference?: string;
  creationDate?: string;
};
