import { useState, useEffect, useRef, useCallback } from "react";
import { fileOpenService } from "@editor/services/fileOpenService";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  beginLoadingLaunchFiles,
  endLoadingLaunchFiles,
  trackLaunchFilePop,
} from "@editor/services/launchFiles";

export function useOpenedFile() {
  const [openedFilePaths, setOpenedFilePaths] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const openedFilePathsRef = useRef<string[]>([]);

  const clearOpenedFilePaths = useCallback(() => {
    if (openedFilePathsRef.current.length > 0) endLoadingLaunchFiles();
    openedFilePathsRef.current = [];
    setOpenedFilePaths([]);
  }, []);

  const consumeOpenedFilePaths = useCallback(() => {
    const current = openedFilePathsRef.current;
    openedFilePathsRef.current = [];
    setOpenedFilePaths([]);
    return current;
  }, []);

  useEffect(() => {
    let disposed = false;
    const readFilesFromStorage = async () => {
      
      await Promise.resolve();
      if (disposed) return;
      console.log("🔍 Reading files from storage...");
      try {
        const filePaths = await trackLaunchFilePop(
          fileOpenService.getOpenedFiles(),
        );
        if (disposed) return;
        console.log("🔍 fileOpenService.getOpenedFiles() returned:", filePaths);

        if (filePaths.length > 0) {
          console.log(
            `✅ Found ${filePaths.length} file(s) in storage:`,
            filePaths,
          );
          
          if (openedFilePathsRef.current.length > 0) endLoadingLaunchFiles();
          beginLoadingLaunchFiles();
          openedFilePathsRef.current = filePaths;
          setOpenedFilePaths(filePaths);
        }
      } catch (error) {
        console.error("❌ Failed to read files from storage:", error);
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    readFilesFromStorage();

    let unlisten: (() => void) | undefined;
    const currentWindow = getCurrentWebviewWindow();
    currentWindow
      .listen("files-changed", async () => {
        console.log(
          `📂 files-changed event received on window '${currentWindow.label}', re-reading storage...`,
        );
        await readFilesFromStorage();
      })
      .then((unlistenFn) => {
        if (disposed) unlistenFn();
        else unlisten = unlistenFn;
      });

    return () => {
      disposed = true;
      if (openedFilePathsRef.current.length > 0) {
        endLoadingLaunchFiles();
        openedFilePathsRef.current = [];
      }
      if (unlisten) unlisten();
    };
  }, []);

  return {
    openedFilePaths,
    loading,
    clearOpenedFilePaths,
    consumeOpenedFilePaths,
  };
}
