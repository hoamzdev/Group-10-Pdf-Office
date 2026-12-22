import { useCallback, useRef } from "react";
import { FileId } from "@editor/types/fileContext";
import { useAllFiles, useFileActions } from "@editor/contexts/file/fileHooks";
import {
  detachedFields,
  notifyOpenFileDeleted,
  saveOrphanAsCopy,
} from "@editor/services/diskFileSync";
import type { DetachedOpenFile } from "@editor/services/pruneMissingRecentFiles";

const RECENTLY_REPORTED_MS = 5000;
const reportedAt = new Map<FileId, number>();

function claimReport(ids: FileId[], now: number): boolean {
  for (const [id, at] of reportedAt) {
    if (now - at > RECENTLY_REPORTED_MS) reportedAt.delete(id);
  }
  const fresh = ids.filter((id) => !reportedAt.has(id));
  ids.forEach((id) => reportedAt.set(id, now));
  return fresh.length > 0;
}

export function __resetDetachReports(): void {
  reportedAt.clear();
}

export function useDiskLinkReconcile() {
  const { actions } = useFileActions();

  const { fileIds, fileStubs } = useAllFiles();
  const openFileIdsRef = useRef<FileId[]>(fileIds);
  openFileIdsRef.current = fileIds;
  const stubsRef = useRef(fileStubs);
  stubsRef.current = fileStubs;

  const onOpenFilesDetached = useCallback(
    (files: DetachedOpenFile[]) => {

      files.forEach((file) =>
        actions.updateHVHFileStub(file.id, detachedFields(file.path)),
      );

      if (
        !claimReport(
          files.map((f) => f.id),
          Date.now(),
        )
      )
        return;

      const single = files.length === 1 ? files[0] : undefined;
      notifyOpenFileDeleted(
        files.map((f) => f.name),
        single
          ? () => {
              const stub = stubsRef.current.find((s) => s.id === single.id);
              if (!stub) return;
              void saveOrphanAsCopy(stub).then((saved) => {
                if (saved)
                  actions.updateHVHFileStub(stub.id, saved.updates);
              });
            }
          : undefined,
      );
    },
    [actions],
  );

  return { openFileIdsRef, onOpenFilesDetached };
}
