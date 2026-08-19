export type RepoSummary = {
  repositoryName: string;
  repositoryId?: string;
};

export type RepositoryDetails = RepoSummary & {
  description?: string;
  defaultBranch?: string;
  lastModifiedDate?: string;
  cloneUrlHttp?: string;
  cloneUrlSsh?: string;
};

export type RepositoryTreeEntry = {
  name: string;
  path: string;
  kind: "folder" | "file" | "symlink" | "submodule";
  objectId?: string;
};

export type RepositoryTree = {
  path: string;
  commitId: string;
  entries: RepositoryTreeEntry[];
};

export type PullRequestSummary = {
  pullRequestId: string;
  title: string;
  description?: string;
  authorArn?: string;
  pullRequestStatus?: string;
  sourceReference?: string;
  destinationReference?: string;
  creationDate?: string;
  isMerged?: boolean;
};

export type ChangeType = "A" | "M" | "D";

export type ChangedFile = {
  path: string;
  changeType: ChangeType;
  beforeBlobId?: string;
  afterBlobId?: string;
};

export type PrDifferences = {
  beforeCommit: string;
  afterCommit: string;
  commentBeforeCommit?: string;
  files: ChangedFile[];
};

export type FileContent =
  | { kind: "text"; path: string; content: string }
  | { kind: "binary"; path: string }
  | { kind: "too-large"; path: string };

export type DiffSide = "original" | "modified";
export type RelativeFileVersion = "BEFORE" | "AFTER";

export type CommentLocation = {
  filePath: string;
  filePosition: number;
  relativeFileVersion: RelativeFileVersion;
};

export type PrComment = {
  commentId: string;
  content: string;
  authorArn?: string;
  inReplyTo?: string;
  creationDate?: string;
};

export type CommentThread = {
  location?: CommentLocation;
  beforeCommitId?: string;
  afterCommitId?: string;
  comments: PrComment[];
};

export type PrCommit = {
  commitId: string;
  message: string;
  authorName?: string;
  date?: string;
  parentId?: string;
};

export type ApprovalStateValue = "APPROVE" | "REVOKE";
export type PrApproval = { userArn: string; approvalState: string };
export type ApprovalInfo = { revisionId: string; approvals: PrApproval[] };

export type MergeStrategy = "FAST_FORWARD" | "SQUASH" | "THREE_WAY";

export type MergeOptionsInfo = {
  strategies: MergeStrategy[];
  sourceCommitId: string;
  destinationCommitId: string;
  baseCommitId?: string;
};

export type MergeResult = {
  isMerged: boolean;
  pullRequestStatus: string;
};
