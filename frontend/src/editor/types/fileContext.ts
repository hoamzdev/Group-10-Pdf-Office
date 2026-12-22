

import { PageOperation } from "@editor/types/pageEditor";
import { FileId, BaseFileMetadata } from "@editor/types/file";
import { generateId } from "@editor/utils/generateId";
import {
  bindPdfAccess,
  getPdfAccess,
  rememberPdfAccess,
} from "@editor/services/pdfAccessService";
import type { DiskUnavailableReason } from "@editor/services/desktopFileLink";

export type { FileId };

export type ClassificationConfidence = "none" | "low" | "medium" | "high";

export interface ProcessedFilePage {
  thumbnail?: string;
  pageNumber?: number;
  originalPageNumber?: number;
  rotation?: number;
  splitBefore?: boolean;
  splitAfter?: boolean;
  width?: number;
  height?: number;
  [key: string]: unknown;
}

export interface ProcessedFileMetadata {
  pages: ProcessedFilePage[];
  totalPages?: number;
  lastProcessed?: number;
  isEncrypted?: boolean;
  
  requiresOpeningPassword?: boolean;
  
  isDamaged?: boolean;
  thumbnailUrl?: string;
  [key: string]: unknown;
}

export interface HVHFileStub extends BaseFileMetadata {
  quickKey?: string; 
  thumbnailUrl?: string; 
  blobUrl?: string; 
  localFilePath?: string;

  diskSyncedSize?: number;
  diskSyncedModifiedMs?: number;

  orphanedFilePath?: string;

  diskConflictAt?: number;

  diskReloadedAt?: number;
  diskUnavailableReason?: DiskUnavailableReason;
  processedFile?: ProcessedFileMetadata; 
  insertAfterPageId?: string; 
  isPinned?: boolean; 
  isDirty?: boolean; 
  
  classificationLabels?: string[];
  
  classificationConfidence?: ClassificationConfidence;
  
  classificationLocked?: boolean;
  
  dataUnavailable?: boolean;
  // Note: File object stored in provider ref, not in state
}

export interface FileContextNormalizedFiles {
  ids: FileId[];
  byId: Record<FileId, HVHFileStub>;
}

export function createFileId(): FileId {
  return generateId() as FileId;
}

export function createQuickKey(file: File): string {
  
  return `${file.name}|${file.size}|${file.lastModified}`;
}

export interface HVHFile extends File {
  readonly fileId: FileId;
  readonly quickKey: string; 
}

export function isHVHFile(file: File | Blob): file is HVHFile {
  const candidate = file as { fileId?: unknown; quickKey?: unknown };
  return (
    file instanceof File &&
    "fileId" in file &&
    typeof candidate.fileId === "string" &&
    "quickKey" in file &&
    typeof candidate.quickKey === "string"
  );
}

export function getFormFillFileId(
  file: File | Blob | null | undefined,
): string | null {
  if (!file) return null;

  if (isHVHFile(file)) {
    return `hvh-${file.fileId}-${file.quickKey}`;
  }

  if (file instanceof File) {
    return `file-${file.name}-${file.size}-${file.lastModified}`;
  }

  return `blob-${file.size || 0}`;
}

export interface DocumentIdentity {
  id: FileId;
  key: string;
}

export function documentBytesReplaced(
  previous: DocumentIdentity | null,
  current: DocumentIdentity | null,
): boolean {
  if (!previous || !current) return false;
  return previous.id === current.id && previous.key !== current.key;
}

export function createHVHFile(
  file: File,
  id?: FileId,
  options?: { bindSessionAccess?: boolean },
): HVHFile {

  if (isHVHFile(file)) {
    if (!id || file.fileId === id) {
      return file;
    }

    const access = getPdfAccess(file);
    file = new File([file], file.name, {
      type: file.type,
      lastModified: file.lastModified,
    });
    if (access) rememberPdfAccess(file, access);
  }

  const fileId = id || createFileId();
  const quickKey = createQuickKey(file);

  Object.defineProperty(file, "fileId", {
    value: fileId,
    writable: false,
    enumerable: true,
    configurable: false,
  });

  Object.defineProperty(file, "quickKey", {
    value: quickKey,
    writable: false,
    enumerable: true,
    configurable: false,
  });

  if (options?.bindSessionAccess !== false) bindPdfAccess(file, fileId);
  return file as HVHFile;
}

export function extractFileIds(files: HVHFile[]): FileId[] {
  return files.map((file) => file.fileId);
}

export function extractFiles(files: HVHFile[]): File[] {
  return files;
}

export function isFileObject(obj: unknown): obj is File | HVHFile {
  const o = obj as {
    name?: unknown;
    size?: unknown;
    type?: unknown;
    lastModified?: unknown;
    arrayBuffer?: unknown;
  };
  return (
    !!obj &&
    typeof o.name === "string" &&
    typeof o.size === "number" &&
    typeof o.type === "string" &&
    typeof o.lastModified === "number" &&
    typeof o.arrayBuffer === "function"
  );
}

export function createNewHVHFileStub(
  file: File,
  id?: FileId,
  thumbnail?: string,
  processedFileMetadata?: ProcessedFileMetadata,
): HVHFileStub {
  const fileId = id || createFileId();
  return {
    id: fileId,
    name: file.name,
    size: file.size,
    type: file.type,
    lastModified: file.lastModified,
    originalFileId: fileId,
    quickKey: createQuickKey(file),
    createdAt: Date.now(),
    isLeaf: true, // New files are leaf nodes by default
    versionNumber: 1, // New files start at version 1
    thumbnailUrl: thumbnail,
    processedFile: processedFileMetadata,
  };
}

export function revokeFileResources(record: HVHFileStub): void {
  
  if (record.thumbnailUrl && record.thumbnailUrl.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(record.thumbnailUrl);
    } catch (error) {
      console.warn("Failed to revoke thumbnail URL:", error);
    }
  }
  if (record.blobUrl && record.blobUrl.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(record.blobUrl);
    } catch (error) {
      console.warn("Failed to revoke blob URL:", error);
    }
  }
  
  if (record.processedFile?.pages) {
    record.processedFile.pages.forEach((page) => {
      if (page.thumbnail && page.thumbnail.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(page.thumbnail);
        } catch (error) {
          console.warn("Failed to revoke page thumbnail URL:", error);
        }
      }
    });
  }
}

export interface ViewerConfig {
  zoom: number;
  currentPage: number;
  viewMode: "single" | "continuous" | "facing";
  sidebarOpen: boolean;
}

export interface FileEditHistory {
  fileId: FileId;
  pageOperations: PageOperation[];
  lastModified: number;
}

export interface FileContextState {
  
  files: {
    ids: FileId[];
    byId: Record<FileId, HVHFileStub>;
  };

  pinnedFiles: Set<FileId>;

  ui: {
    selectedFileIds: FileId[];
    selectedPageNumbers: number[];
    isProcessing: boolean;
    processingProgress: number;
    hasUnsavedChanges: boolean;
    errorFileIds: FileId[]; 
  };
}

export type FileContextAction =
  
  | { type: "ADD_FILES"; payload: { hvhFileStubs: HVHFileStub[] } }
  | { type: "REMOVE_FILES"; payload: { fileIds: FileId[] } }
  | {
      type: "UPDATE_FILE_RECORD";
      payload: { id: FileId; updates: Partial<HVHFileStub> };
    }
  | { type: "REORDER_FILES"; payload: { orderedFileIds: FileId[] } }

  // Pinned files actions
  | { type: "PIN_FILE"; payload: { fileId: FileId } }
  | { type: "UNPIN_FILE"; payload: { fileId: FileId } }
  | {
      type: "CONSUME_FILES";
      payload: {
        inputFileIds: FileId[];
        outputHVHFileStubs: HVHFileStub[];
        
        silent?: boolean;
      };
    }
  | {
      type: "UNDO_CONSUME_FILES";
      payload: {
        inputHVHFileStubs: HVHFileStub[];
        outputFileIds: FileId[];
      };
    }

  // UI actions
  | { type: "SET_SELECTED_FILES"; payload: { fileIds: FileId[] } }
  | { type: "ADD_SELECTED_FILES"; payload: { fileIds: FileId[] } }
  | { type: "SET_SELECTED_PAGES"; payload: { pageNumbers: number[] } }
  | { type: "CLEAR_SELECTIONS" }
  | {
      type: "SET_PROCESSING";
      payload: { isProcessing: boolean; progress: number };
    }
  | { type: "MARK_FILE_ERROR"; payload: { fileId: FileId } }
  | { type: "CLEAR_FILE_ERROR"; payload: { fileId: FileId } }
  | { type: "CLEAR_ALL_FILE_ERRORS" }

  // Navigation guard actions (minimal for file-related unsaved changes only)
  | { type: "SET_UNSAVED_CHANGES"; payload: { hasChanges: boolean } }

  // Context management
  | { type: "RESET_CONTEXT" };

export interface FileContextActions {
  
  addFiles: (
    files: File[],
    options?: {
      insertAfterPageId?: string;
      selectFiles?: boolean;
      skipUploadTracking?: boolean;
      
      derivedFromTool?: boolean;
    },
  ) => Promise<HVHFile[]>;
  addFilesWithOptions: (
    files: File[],
    options?: {
      insertAfterPageId?: string;
      selectFiles?: boolean;
      autoUnzip?: boolean;
      autoUnzipFileLimit?: number;
      skipAutoUnzip?: boolean;
      confirmLargeExtraction?: (
        fileCount: number,
        fileName: string,
      ) => Promise<boolean>;
      allowDuplicates?: boolean;
      skipUploadTracking?: boolean;
    },
  ) => Promise<HVHFile[]>;
  addHVHFileStubs: (
    hvhFileStubs: HVHFileStub[],
    options?: { insertAfterPageId?: string; selectFiles?: boolean },
  ) => Promise<HVHFile[]>;
  removeFiles: (
    fileIds: FileId[],
    deleteFromStorage?: boolean,
  ) => Promise<void>;
  updateHVHFileStub: (
    id: FileId,
    updates: Partial<HVHFileStub>,
  ) => void;
  
  reconcileOpenFiles: (locations: string[]) => Promise<void>;
  reorderFiles: (orderedFileIds: FileId[]) => void;
  clearAllFiles: () => Promise<void>;
  clearAllData: () => Promise<void>;
  
  clearRecentFiles: (
    fileIds: FileId[],
    spare?: ReadonlySet<string>,
  ) => Promise<FileId[]>;

  pinFile: (file: HVHFile) => void;
  unpinFile: (file: HVHFile) => void;

  consumeFiles: (
    inputFileIds: FileId[],
    outputHVHFiles: HVHFile[],
    outputHVHFileStubs: HVHFileStub[],
    options?: { silent?: boolean },
  ) => Promise<FileId[]>;
  undoConsumeFiles: (
    inputFiles: File[],
    inputHVHFileStubs: HVHFileStub[],
    outputFileIds: FileId[],
  ) => Promise<void>;
  
  setSelectedFiles: (fileIds: FileId[]) => void;
  setSelectedPages: (pageNumbers: number[]) => void;
  clearSelections: () => void;
  markFileError: (fileId: FileId) => void;
  clearFileError: (fileId: FileId) => void;
  clearAllFileErrors: () => void;

  setProcessing: (isProcessing: boolean, progress?: number) => void;

  setHasUnsavedChanges: (hasChanges: boolean) => void;

  resetContext: () => void;

  trackBlobUrl: (url: string) => void;
  scheduleCleanup: (fileId: FileId, delay?: number) => void;
  cleanupFile: (fileId: FileId) => void;
  openEncryptedUnlockPrompt: (fileId: FileId) => void;
  
  requestPdfOwnerAccess: (
    fileId: FileId,
    action: string,
    preservationReason?: string,
  ) => Promise<boolean>;
  
  createUnprotectedCopy: (fileId: FileId) => Promise<void>;
  
  unlockPreviewPdf: (
    file: File,
    password: string,
    signal: AbortSignal,
  ) => Promise<void>;
}

export interface FileContextSelectors {
  getFile: (id: FileId) => HVHFile | undefined;
  getFiles: (ids?: FileId[]) => HVHFile[];
  getHVHFileStub: (id: FileId) => HVHFileStub | undefined;
  getHVHFileStubs: (ids?: FileId[]) => HVHFileStub[];
  getAllFileIds: () => FileId[];
  getSelectedFiles: () => HVHFile[];
  getSelectedHVHFileStubs: () => HVHFileStub[];
  getPinnedFileIds: () => FileId[];
  getPinnedFiles: () => HVHFile[];
  getPinnedHVHFileStubs: () => HVHFileStub[];
  isFilePinned: (file: HVHFile) => boolean;
  getFilesSignature: () => string;
}

export interface FileContextProviderProps {
  children: React.ReactNode;
  enableUrlSync?: boolean;
  enablePersistence?: boolean;
  maxCacheSize?: number;
}

export interface FileContextStateValue {
  state: FileContextState;
  selectors: FileContextSelectors;
}

export interface FileContextActionsValue {
  actions: FileContextActions;
  dispatch: (action: FileContextAction) => void;
}
