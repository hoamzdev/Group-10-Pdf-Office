

import React, {
  createContext,
  useContext,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { fileStorage } from "@editor/services/fileStorage";
import { FileId } from "@editor/types/file";
import { FolderId } from "@editor/types/folder";
import {
  HVHFileStub,
  createHVHFile,
  createQuickKey,
} from "@editor/types/fileContext";
import { generateThumbnailForFile } from "@editor/utils/thumbnailUtils";

const DEBUG = process.env.NODE_ENV === "development";

const MAX_CACHE_SIZE = 50;

interface IndexedDBContextValue {
  
  saveFile: (
    file: File,
    fileId: FileId,
    existingThumbnail?: string,
  ) => Promise<HVHFileStub>;
  loadFile: (fileId: FileId) => Promise<File | null>;
  loadMetadata: (fileId: FileId) => Promise<HVHFileStub | null>;
  deleteFile: (fileId: FileId) => Promise<void>;

  loadAllMetadata: () => Promise<HVHFileStub[]>;
  loadLeafMetadata: () => Promise<HVHFileStub[]>; 
  deleteMultiple: (fileIds: FileId[]) => Promise<void>;
  clearAll: () => Promise<void>;

  getStorageStats: () => Promise<{
    used: number;
    available: number;
    fileCount: number;
  }>;
  updateThumbnail: (
    fileId: FileId,
    thumbnail: string,
    isEncrypted?: boolean,
  ) => Promise<boolean>;
  markFileAsProcessed: (fileId: FileId) => Promise<boolean>;

  moveFilesToFolder: (
    fileIds: FileId[],
    folderId: FolderId | null,
  ) => Promise<FileId[]>;
  clearFolderForFiles: (folderIds: FolderId[]) => Promise<number>;

  bumpRevision: () => void;
}

const IndexedDBContext = createContext<IndexedDBContextValue | null>(null);

const IndexedDBRevisionContext = createContext<number>(0);

interface IndexedDBProviderProps {
  children: React.ReactNode;
}

export function IndexedDBProvider({ children }: IndexedDBProviderProps) {
  const [revision, setRevision] = useState(0);
  const bumpRevision = useCallback(() => setRevision((r) => r + 1), []);

  const fileCache = useRef(
    new Map<FileId, { file: File; lastAccessed: number }>(),
  );

  const evictLRUEntries = useCallback(() => {
    if (fileCache.current.size <= MAX_CACHE_SIZE) return;

    const entries = Array.from(fileCache.current.entries()).sort(
      ([, a], [, b]) => a.lastAccessed - b.lastAccessed,
    );

    const toRemove = entries.slice(0, fileCache.current.size - MAX_CACHE_SIZE);
    toRemove.forEach(([fileId]) => {
      fileCache.current.delete(fileId);
    });

    if (DEBUG) console.log(`🗂️ Evicted ${toRemove.length} LRU cache entries`);
  }, []);

  const saveFile = useCallback(
    async (
      file: File,
      fileId: FileId,
      existingThumbnail?: string,
    ): Promise<HVHFileStub> => {

      const generated =
        existingThumbnail ?? (await generateThumbnailForFile(file));
      const thumbnail = generated || undefined;

      const hvhFile = createHVHFile(file, fileId);

      const stub: HVHFileStub = {
        id: fileId,
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
        quickKey: createQuickKey(file),
        thumbnailUrl: thumbnail,
        isLeaf: true,
        createdAt: Date.now(),
        versionNumber: 1,
        originalFileId: fileId,
        toolHistory: [],
      };

      await fileStorage.storeHVHFile(hvhFile, stub);
      const storedFile = await fileStorage.getHVHFileStub(fileId);

      fileCache.current.set(fileId, { file, lastAccessed: Date.now() });
      evictLRUEntries();

      if (!storedFile) {
        throw new Error(
          `Failed to retrieve stored file after saving: ${file.name}`,
        );
      }

      bumpRevision();
      return storedFile;
    },
    [bumpRevision],
  );

  const loadFile = useCallback(
    async (fileId: FileId): Promise<File | null> => {
      
      const cached = fileCache.current.get(fileId);
      if (cached) {
        
        cached.lastAccessed = Date.now();
        return cached.file;
      }

      const storedFile = await fileStorage.getHVHFile(fileId);
      if (!storedFile) return null;

      const file = storedFile;

      fileCache.current.set(fileId, { file, lastAccessed: Date.now() });
      evictLRUEntries();

      return file;
    },
    [evictLRUEntries],
  );

  const loadMetadata = useCallback(
    async (fileId: FileId): Promise<HVHFileStub | null> => {
      
      return await fileStorage.getHVHFileStub(fileId);
    },
    [],
  );

  const deleteFile = useCallback(
    async (fileId: FileId): Promise<void> => {
      
      fileCache.current.delete(fileId);

      await fileStorage.deleteHVHFile(fileId);
      bumpRevision();
    },
    [bumpRevision],
  );

  const loadLeafMetadata = useCallback(async (): Promise<
    HVHFileStub[]
  > => {
    const metadata = await fileStorage.getLeafHVHFileStubs();

    return metadata;
  }, []);

  const loadAllMetadata = useCallback(async (): Promise<HVHFileStub[]> => {
    const metadata = await fileStorage.getAllHVHFileStubs();

    return metadata;
  }, []);

  const deleteMultiple = useCallback(
    async (fileIds: FileId[]): Promise<void> => {
      
      fileIds.forEach((id) => fileCache.current.delete(id));

      await fileStorage.deleteMultipleHVHFiles(fileIds);
      bumpRevision();
    },
    [bumpRevision],
  );

  const clearAll = useCallback(async (): Promise<void> => {
    
    fileCache.current.clear();

    await fileStorage.clearAll();
    bumpRevision();
  }, [bumpRevision]);

  const getStorageStats = useCallback(async () => {
    return await fileStorage.getStorageStats();
  }, []);

  const updateThumbnail = useCallback(
    async (
      fileId: FileId,
      thumbnail: string,
      isEncrypted?: boolean,
    ): Promise<boolean> => {
      const result = await fileStorage.updateThumbnail(
        fileId,
        thumbnail,
        isEncrypted,
      );
      if (result) bumpRevision();
      return result;
    },
    [bumpRevision],
  );

  const markFileAsProcessed = useCallback(
    async (fileId: FileId): Promise<boolean> => {
      const result = await fileStorage.markFileAsProcessed(fileId);
      if (result) bumpRevision();
      return result;
    },
    [bumpRevision],
  );

  const moveFilesToFolder = useCallback(
    async (fileIds: FileId[], folderId: FolderId | null): Promise<FileId[]> => {
      const updated = await fileStorage.moveFilesToFolder(fileIds, folderId);
      if (updated.length > 0) bumpRevision();
      return updated;
    },
    [bumpRevision],
  );

  const clearFolderForFiles = useCallback(
    async (folderIds: FolderId[]): Promise<number> => {
      const cleared = await fileStorage.clearFolderForFiles(folderIds);
      if (cleared > 0) bumpRevision();
      return cleared;
    },
    [bumpRevision],
  );

  const value = useMemo<IndexedDBContextValue>(
    () => ({
      saveFile,
      loadFile,
      loadMetadata,
      deleteFile,
      loadAllMetadata,
      loadLeafMetadata,
      deleteMultiple,
      clearAll,
      getStorageStats,
      updateThumbnail,
      markFileAsProcessed,
      moveFilesToFolder,
      clearFolderForFiles,
      bumpRevision,
    }),
    [
      saveFile,
      loadFile,
      loadMetadata,
      deleteFile,
      loadAllMetadata,
      loadLeafMetadata,
      deleteMultiple,
      clearAll,
      getStorageStats,
      updateThumbnail,
      markFileAsProcessed,
      moveFilesToFolder,
      clearFolderForFiles,
      bumpRevision,
    ],
  );

  return (
    <IndexedDBContext.Provider value={value}>
      <IndexedDBRevisionContext.Provider value={revision}>
        {children}
      </IndexedDBRevisionContext.Provider>
    </IndexedDBContext.Provider>
  );
}

export function useIndexedDB() {
  const context = useContext(IndexedDBContext);
  if (!context) {
    throw new Error("useIndexedDB must be used within an IndexedDBProvider");
  }
  return context;
}

export function useIndexedDBRevision(): number {
  return useContext(IndexedDBRevisionContext);
}
