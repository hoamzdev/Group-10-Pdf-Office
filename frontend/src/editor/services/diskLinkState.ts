import { HVHFileStub } from "@editor/types/fileContext";

export type DiskLinkState =
  
  | "none"
  /** Backed by a real file that is present and matches what we hold. */
  | "linked"
  /** Came from disk, but the original is gone. Saving needs a new location. */
  | "orphaned"
  | "unavailable"
  /** Disk moved on while we held unsaved edits; two real versions exist. */
  | "conflict";

export function diskLinkState(
  stub: Pick<
    HVHFileStub,
    | "localFilePath"
    | "orphanedFilePath"
    | "diskConflictAt"
    | "diskUnavailableReason"
  >,
): DiskLinkState {
  if (stub.localFilePath) {
    if (stub.diskConflictAt) return "conflict";
    return stub.diskUnavailableReason ? "unavailable" : "linked";
  }
  return stub.orphanedFilePath ? "orphaned" : "none";
}
