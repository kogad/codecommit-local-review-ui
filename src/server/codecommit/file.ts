import { CodeCommitClient, GetFileCommand } from "@aws-sdk/client-codecommit";
import type { FileContent } from "../../shared/types";
import { isBinaryContent } from "../domain/binary";

export async function getFileContent(
  client: CodeCommitClient,
  repositoryName: string,
  commitSpecifier: string,
  filePath: string,
): Promise<FileContent> {
  try {
    const res = await client.send(
      new GetFileCommand({ repositoryName, commitSpecifier, filePath }),
    );
    const bytes = res.fileContent ?? new Uint8Array();
    if (isBinaryContent(bytes)) {
      return { kind: "binary", path: filePath };
    }
    return { kind: "text", path: filePath, content: new TextDecoder().decode(bytes) };
  } catch (err) {
    if (err instanceof Error && err.name === "FileTooLargeException") {
      return { kind: "too-large", path: filePath };
    }
    throw err;
  }
}
