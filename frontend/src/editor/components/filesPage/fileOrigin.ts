import { HVHFileStub } from "@editor/types/fileContext";
import type { FolderId, FolderRecord } from "@editor/types/folder";

export type FileOrigin = "local" | "cloud" | "shared-with-me";

export function isBrowserOnlyFile(file: HVHFileStub): boolean {
  return getFileOrigin(file) === "local" && !file.localFilePath;
}

export function getFileOrigin(file: HVHFileStub): FileOrigin {
  if (file.remoteSharedViaLink || file.remoteOwnedByCurrentUser === false) {
    return "shared-with-me";
  }
  if (file.remoteStorageId) {
    return "cloud";
  }
  return "local";
}

export function isUnfiledLocalFile(
  file: HVHFileStub,
  foldersById: ReadonlyMap<FolderId, FolderRecord>,
): boolean {
  return (
    getFileOrigin(file) === "local" &&
    (!file.folderId || !foldersById.has(file.folderId))
  );
}
