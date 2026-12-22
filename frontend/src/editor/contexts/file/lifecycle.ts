

import { FileId } from "@editor/types/file";
import { releaseSharedDocumentWhenIdle } from "@editor/services/pdfiumService";
import { releaseDocumentBytes } from "@editor/services/documentBytesCache";
import {
  forgetPdfAccess,
  getPdfAccess,
  rememberPdfAccess,
} from "@editor/services/pdfAccessService";
import {
  FileContextAction,
  FileContextState,
  HVHFileStub,
  ProcessedFilePage,
  createHVHFile,
} from "@editor/types/fileContext";
import {
  forgetFile,
  noteFileSaved,
  persistedSourceFields,
} from "@editor/contexts/file/storedFileReconciler";

const DEBUG = process.env.NODE_ENV === "development";

export class FileLifecycleManager {
  private cleanupTimers = new Map<string, number>();
  private blobUrls = new Set<string>();
  private fileGenerations = new Map<string, number>(); 

  constructor(
    private filesRef: React.RefObject<Map<FileId, File>>,
    private dispatch: React.Dispatch<FileContextAction>,
  ) {}

  trackBlobUrl = (url: string): void => {
    
    if (url.startsWith("blob:")) {
      this.blobUrls.add(url);
    }
  };

  private revokeBlobUrl = (url: string): void => {
    if (!url.startsWith("blob:")) return;
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revocation errors.
    }
    this.blobUrls.delete(url);
  };

  cleanupFile = (
    fileId: FileId,
    stateRef?: React.RefObject<FileContextState>,
  ): void => {
    forgetFile(fileId);
    
    this.cleanupAllResourcesForFile(fileId, stateRef);

    this.dispatch({ type: "REMOVE_FILES", payload: { fileIds: [fileId] } });
  };

  cleanupAllFiles = (): void => {
    forgetPdfAccess([...this.filesRef.current.keys()]);
    
    this.blobUrls.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revocation errors
      }
    });
    this.blobUrls.clear();

    this.cleanupTimers.forEach((timer) => clearTimeout(timer));
    this.cleanupTimers.clear();
    this.fileGenerations.clear();

    releaseSharedDocumentWhenIdle();

    this.filesRef.current.clear();
  };

  scheduleCleanup = (
    fileId: FileId,
    delay: number = 30000,
    stateRef?: React.RefObject<FileContextState>,
  ): void => {
    
    const existingTimer = this.cleanupTimers.get(fileId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.cleanupTimers.delete(fileId);
    }

    if (delay < 0) {
      return;
    }

    const currentGen = (this.fileGenerations.get(fileId) || 0) + 1;
    this.fileGenerations.set(fileId, currentGen);

    const timer = window.setTimeout(() => {
      
      if (this.fileGenerations.get(fileId) === currentGen) {
        this.cleanupFile(fileId, stateRef);
      } else {
        if (DEBUG)
          console.log(
            `🗂️ Skipped stale cleanup for file ${fileId} (generation mismatch)`,
          );
      }
    }, delay);

    this.cleanupTimers.set(fileId, timer);
  };

  removeFiles = (
    fileIds: FileId[],
    stateRef?: React.RefObject<FileContextState>,
  ): void => {
    fileIds.forEach((fileId) => {
      forgetFile(fileId);
      
      this.cleanupAllResourcesForFile(fileId, stateRef);
    });

    this.dispatch({ type: "REMOVE_FILES", payload: { fileIds } });
  };

  private cleanupAllResourcesForFile = (
    fileId: FileId,
    stateRef?: React.RefObject<FileContextState>,
  ): void => {
    forgetPdfAccess([fileId]);
    const file = this.filesRef.current.get(fileId);
    this.filesRef.current.delete(fileId);

    const timer = this.cleanupTimers.get(fileId);
    if (timer) {
      clearTimeout(timer);
      this.cleanupTimers.delete(fileId);
    }
    this.fileGenerations.delete(fileId);

    releaseSharedDocumentWhenIdle();
    if (file) releaseDocumentBytes(file);

    if (stateRef) {
      const record = stateRef.current.files.byId[fileId];
      if (record) {
        
        if (record.thumbnailUrl) this.revokeBlobUrl(record.thumbnailUrl);

        if (record.blobUrl) this.revokeBlobUrl(record.blobUrl);

        if (record.processedFile?.pages) {
          record.processedFile.pages.forEach((page: ProcessedFilePage) => {
            if (page.thumbnail) this.revokeBlobUrl(page.thumbnail);
          });
        }
      }
    }
  };

  updateHVHFileStub = (
    fileId: FileId,
    updates: Partial<HVHFileStub>,
    stateRef?: React.RefObject<FileContextState>,
  ): void => {
    
    if (!this.filesRef.current.has(fileId)) {
      if (DEBUG)
        console.warn(
          `🗂️ Attempted to update removed file (filesRef): ${fileId}`,
        );
      return;
    }

    if (stateRef && !stateRef.current.files.byId[fileId]) {
      if (DEBUG)
        console.warn(`🗂️ Attempted to update removed file (state): ${fileId}`);
      return;
    }

    const held = this.filesRef.current.get(fileId);
    if (held && updates.name !== undefined && updates.name !== held.name) {
      const access = getPdfAccess(held);
      const renamed = new File([held], updates.name, {
        type: held.type,
        lastModified: held.lastModified,
      });
      const renamedFile = createHVHFile(renamed, fileId);
      this.filesRef.current.set(fileId, renamedFile);
      if (access) rememberPdfAccess(renamedFile, access);
    }

    this.dispatch({
      type: "UPDATE_FILE_RECORD",
      payload: { id: fileId, updates },
    });

    const linkUpdates = persistedSourceFields(updates);
    if (linkUpdates) {
      void import("@editor/services/fileStorage")
        .then(({ fileStorage }) =>
          fileStorage.updateFileMetadata(fileId, linkUpdates),
        )
        .catch((error) =>
          console.error(
            `[Lifecycle] Failed to persist disk link for ${fileId}:`,
            error,
          ),
        );
    }

    noteFileSaved(fileId, updates, (patch) =>
      this.dispatch({
        type: "UPDATE_FILE_RECORD",
        payload: { id: fileId, updates: patch },
      }),
    );
  };

  destroy = (): void => {
    this.cleanupAllFiles();
  };
}
