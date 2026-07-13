import type { DiffSide, RelativeFileVersion } from "./types";

// CodeCommit の relativeFileVersion(BEFORE=destination/AFTER=source) と
// Monaco DiffEditor の2モデル(original=左/modified=右)の対応を1箇所に集約する。
// filePosition は1始まりの実ファイル行番号で、Monaco 各モデルの行番号と一致する。
export function sideToRelativeFileVersion(side: DiffSide): RelativeFileVersion {
  return side === "modified" ? "AFTER" : "BEFORE";
}

export function relativeFileVersionToSide(version: RelativeFileVersion): DiffSide {
  return version === "AFTER" ? "modified" : "original";
}
