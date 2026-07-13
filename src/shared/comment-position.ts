import type { DiffSide, RelativeFileVersion } from "./types";

// CodeCommit の relativeFileVersion(BEFORE=destination/AFTER=source) と
// 差分ビューの2側(original=旧/左, modified=新/右。@git-diff-view の SplitSide.old/new に対応)の
// 対応を1箇所に集約する。filePosition は1始まりの実ファイル行番号で、各側の行番号と一致する。
export function sideToRelativeFileVersion(side: DiffSide): RelativeFileVersion {
  return side === "modified" ? "AFTER" : "BEFORE";
}

export function relativeFileVersionToSide(version: RelativeFileVersion): DiffSide {
  return version === "AFTER" ? "modified" : "original";
}
