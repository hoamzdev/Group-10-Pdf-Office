import { HVHFileStub, FileId } from "@editor/types/fileContext";
import { fileStorage } from "@editor/services/fileStorage";
import {
  DiskUnavailableReason,
  desktopFileLinkingSupported,
  getDiskFileState,
} from "@editor/services/desktopFileLink";
import {
  detachedFields,
  diskAvailabilityFields,
} from "@editor/services/diskFileSync";
import type {
  DetachedOpenFile,
  PruneOptions,
} from "@editor/services/pruneMissingRecentFiles.core";

export type { DetachedOpenFile, PruneOptions };

export function hasLocalRecord(stub: HVHFileStub): boolean {
  return !stub.id.startsWith("server-") && !stub.id.startsWith("shared-");
}

export function isPristineLocalPassthrough(stub: HVHFileStub): boolean {
  return (
    !stub.isDirty &&
    stub.isLeaf !== false &&
    (stub.versionNumber ?? 1) === 1 &&
    (stub.toolHistory?.length ?? 0) === 0
  );
}

export async function pruneMissingRecentFiles(
  stubs: HVHFileStub[],
  options: PruneOptions = {},
): Promise<HVHFileStub[]> {
  if (!desktopFileLinkingSupported) return stubs;

  const linked = stubs.filter(
    (stub) =>
      stub.localFilePath && !stub.remoteStorageId && hasLocalRecord(stub),
  );
  if (linked.length === 0) return stubs;

  const states = await Promise.all(
    linked.map((stub) => getDiskFileState(stub.localFilePath!)),
  );

  const marks = new Map<FileId, DiskUnavailableReason | undefined>(
    linked.map((stub, i) => [
      stub.id,
      diskAvailabilityFields(states[i]).diskUnavailableReason,
    ]),
  );

  const openIds = options.openFileIds;
  const toDelete: FileId[] = [];
  const toDetach: HVHFileStub[] = [];
  const detachedOpen: DetachedOpenFile[] = [];
  linked.forEach((stub, i) => {
    if (states[i].availability !== "gone") return;
    if (openIds?.has(stub.id)) {
      toDetach.push(stub);
      detachedOpen.push({
        id: stub.id,
        name: stub.name,
        path: stub.localFilePath!,
      });
    } else if (isPristineLocalPassthrough(stub)) {
      toDelete.push(stub.id);
    } else {
      toDetach.push(stub);
    }
  });

  if (detachedOpen.length > 0) {
    options.onOpenFilesDetached?.(detachedOpen);
  }

  const remarked = linked.some(
    (stub) => marks.get(stub.id) !== stub.diskUnavailableReason,
  );
  if (toDelete.length === 0 && toDetach.length === 0 && !remarked) return stubs;

  if (toDelete.length > 0) {
    try {
      await fileStorage.deleteMultipleHVHFiles(toDelete);
    } catch (error) {
      console.error("[pruneMissingRecentFiles] delete failed:", error);
    }
  }
  if (toDetach.length > 0) {
    await Promise.all(
      toDetach.map((stub) =>
        fileStorage
          .updateFileMetadata(stub.id, detachedFields(stub.localFilePath))
          .catch((error) =>
            console.error("[pruneMissingRecentFiles] detach failed:", error),
          ),
      ),
    );
  }

  const deleteSet = new Set<FileId>(toDelete);
  const detachSet = new Map<FileId, string | undefined>(
    toDetach.map((stub) => [stub.id, stub.localFilePath]),
  );
  return stubs
    .filter((stub) => !deleteSet.has(stub.id))
    .map((stub) => {
      if (detachSet.has(stub.id)) {
        return { ...stub, ...detachedFields(detachSet.get(stub.id)) };
      }
      if (!marks.has(stub.id)) return stub;
      const mark = marks.get(stub.id);
      if (mark === stub.diskUnavailableReason) return stub;
      return { ...stub, diskUnavailableReason: mark };
    });
}
