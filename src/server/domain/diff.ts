import type { ChangedFile, ChangeType } from "../../shared/types";

type BlobMeta = { blobId?: string; path?: string; mode?: string };
type RawDifference = {
  beforeBlob?: BlobMeta;
  afterBlob?: BlobMeta;
  changeType?: string;
};

export function toChangedFiles(differences: RawDifference[]): ChangedFile[] {
  const files: ChangedFile[] = [];
  for (const diff of differences) {
    const path = diff.afterBlob?.path ?? diff.beforeBlob?.path;
    if (!path) continue;
    files.push({
      path,
      changeType: (diff.changeType ?? "M") as ChangeType,
      beforeBlobId: diff.beforeBlob?.blobId,
      afterBlobId: diff.afterBlob?.blobId,
    });
  }
  return files;
}
