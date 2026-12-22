import { useEffect, useRef } from "react";
import { fileOpenService } from "@editor/services/fileOpenService";
import { fileStorage } from "@editor/services/fileStorage";
import { materializeServerStubs } from "@editor/services/fileSyncService";
import { useFileActions } from "@editor/contexts/file/fileHooks";
import { HVHFileStub } from "@editor/types/fileContext";
import { FileId } from "@editor/types/file";

export function useOpenWindowFiles() {
  const { actions } = useFileActions();
  const consumedRef = useRef(false);

  useEffect(() => {
    if (consumedRef.current) return;

    const loadPendingFiles = async () => {
      const fileIds = await fileOpenService.popWindowFileIds();
      if (fileIds.length === 0) return;
      consumedRef.current = true;

      const stubs = (
        await Promise.all(
          fileIds.map((id) => fileStorage.getHVHFileStub(id as FileId)),
        )
      ).filter((s): s is HVHFileStub => Boolean(s));

      if (stubs.length === 0) {
        console.warn(
          "[Desktop] open-in-new-window: no stored files found for ids",
          fileIds,
        );
        return;
      }

      const { stubs: materialized } = await materializeServerStubs(stubs, {
        addFiles: actions.addFilesWithOptions,
        updateStub: actions.updateHVHFileStub,
      });

      if (materialized.length > 0) {
        await actions.addHVHFileStubs(materialized, { selectFiles: true });
        console.log(
          `[Desktop] Opened ${materialized.length} stored file(s) in new window`,
        );
      }
    };

    loadPendingFiles().catch((error) => {
      console.error("[Desktop] Failed to load files for new window:", error);
    });
  }, [actions]);
}
