import { useState, useCallback } from "react";
import { useIndexedDB } from "@editor/contexts/IndexedDBContext";
import { fileStorage } from "@editor/services/fileStorage";
import { pruneMissingRecentFiles } from "@editor/services/pruneMissingRecentFiles";
import { HVHFileStub, HVHFile } from "@editor/types/fileContext";
import { FileId } from "@editor/types/fileContext";
import { useDiskLinkReconcile } from "@editor/hooks/useDiskLinkReconcile";

export const useFileManager = () => {
  const [loading, setLoading] = useState(false);
  const indexedDB = useIndexedDB();

  const { openFileIdsRef, onOpenFilesDetached } = useDiskLinkReconcile();

  const convertToFile = useCallback(
    async (fileStub: HVHFileStub): Promise<File> => {
      if (!indexedDB) {
        throw new Error("IndexedDB context not available");
      }

      if (fileStub.id) {
        const file = await indexedDB.loadFile(fileStub.id);
        if (file) {
          return file;
        }
      }
      throw new Error(
        `File not found in storage: ${fileStub.name} (ID: ${fileStub.id})`,
      );
    },
    [indexedDB],
  );

  const loadRecentFiles = useCallback(async (): Promise<HVHFileStub[]> => {
    setLoading(true);
    try {
      if (!indexedDB) {
        return [];
      }

      const storedStubs = await fileStorage.getLeafHVHFileStubs();

      const hvhFileStubs = await pruneMissingRecentFiles(storedStubs, {
        openFileIds: new Set(openFileIdsRef.current),
        onOpenFilesDetached,
      });
      return [...hvhFileStubs].sort(
        (a, b) => (b.lastModified || 0) - (a.lastModified || 0),
      );
    } catch (error) {
      console.error("Failed to load recent files:", error);
      return [];
    } finally {
      setLoading(false);
    }
  }, [indexedDB, openFileIdsRef, onOpenFilesDetached]);

  const handleRemoveFile = useCallback(
    async (
      index: number,
      files: HVHFileStub[],
      setFiles: (files: HVHFileStub[]) => void,
      onRemovedFromWorkbench?: (fileId: FileId) => void,
      onDeleteFailed?: () => void,
    ) => {
      const file = files[index];
      if (!file.id) {
        throw new Error("File ID is required for removal");
      }
      if (!indexedDB) {
        throw new Error("IndexedDB context not available");
      }
      
      setFiles(files.filter((_, i) => i !== index));
      onRemovedFromWorkbench?.(file.id);

      void fileStorage
        .orphanedAncestorIds([file.id])
        .then((orphans) =>
          orphans.length > 0
            ? fileStorage.deleteMultipleHVHFiles(orphans)
            : undefined,
        )
        .catch((error) =>
          console.warn("Failed to remove superseded versions:", error),
        );
      indexedDB.deleteFile(file.id).catch((error) => {
        console.error("Failed to remove file from IndexedDB:", error);
        
        if (onDeleteFailed) {
          onDeleteFailed();
        } else {
          
          setFiles([...files]);
        }
      });
    },
    [indexedDB],
  );

  const storeFile = useCallback(
    async (file: File, fileId: FileId) => {
      if (!indexedDB) {
        throw new Error("IndexedDB context not available");
      }
      try {
        
        const metadata = await indexedDB.saveFile(file, fileId);

        const arrayBuffer = await file.arrayBuffer();

        return {
          id: fileId,
          name: file.name,
          type: file.type,
          size: file.size,
          lastModified: file.lastModified,
          data: arrayBuffer,
          thumbnail: metadata.thumbnailUrl,
        };
      } catch (error) {
        console.error("Failed to store file:", error);
        throw error;
      }
    },
    [indexedDB],
  );

  const createFileSelectionHandlers = useCallback(
    (selectedFiles: FileId[], setSelectedFiles: (files: FileId[]) => void) => {
      const toggleSelection = (fileId: FileId) => {
        setSelectedFiles(
          selectedFiles.includes(fileId)
            ? selectedFiles.filter((id) => id !== fileId)
            : [...selectedFiles, fileId],
        );
      };

      const clearSelection = () => {
        setSelectedFiles([]);
      };

      const selectMultipleFiles = async (
        files: HVHFileStub[],
        onHVHFilesSelect: (hvhFiles: HVHFile[]) => void,
      ) => {
        if (selectedFiles.length === 0) return;

        try {
          
          const selectedFileObjects = files.filter((f) =>
            selectedFiles.includes(f.id),
          );

          const hvhFiles = await Promise.all(
            selectedFileObjects.map(async (stub) => {
              const hvhFile = await fileStorage.getHVHFile(stub.id);
              if (!hvhFile) {
                throw new Error(`File not found in storage: ${stub.name}`);
              }
              return hvhFile;
            }),
          );

          onHVHFilesSelect(hvhFiles);
          clearSelection();
        } catch (error) {
          console.error("Failed to load selected files:", error);
          throw error;
        }
      };

      return {
        toggleSelection,
        clearSelection,
        selectMultipleFiles,
      };
    },
    [convertToFile],
  );

  const touchFile = useCallback(
    async (id: FileId) => {
      if (!indexedDB) {
        console.warn("IndexedDB context not available for touch operation");
        return;
      }
      try {

        await indexedDB.loadFile(id);
      } catch (error) {
        console.error("Failed to touch file:", error);
      }
    },
    [indexedDB],
  );

  return {
    loading,
    convertToFile,
    loadRecentFiles,
    handleRemoveFile,
    storeFile,
    touchFile,
    createFileSelectionHandlers,
  };
};
