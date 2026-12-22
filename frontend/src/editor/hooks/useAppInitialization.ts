import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useOpenedFile } from "@editor/hooks/useOpenedFile";
import { fileOpenService } from "@editor/services/fileOpenService";
import { useFileManagement } from "@editor/contexts/file/fileHooks";
import { pendingFilePathMappings } from "@editor/services/pendingFilePathMappings";
import { captureDroppedFilePaths } from "@editor/services/fileImportPaths";
import { captureDropDiagnostics } from "@editor/services/dropDiagnostics";
import { endLoadingLaunchFiles } from "@editor/services/launchFiles";

export function useAppInitialization(): void {
  useEffect(captureDroppedFilePaths, []);
  useEffect(captureDropDiagnostics, []);

  useEffect(() => {
    void invoke("install_drag_capture").catch(() => {});
  }, []);

  const { addFiles } = useFileManagement();

  const {
    openedFilePaths,
    loading: openedFileLoading,
    consumeOpenedFilePaths,
  } = useOpenedFile();

  useEffect(() => {
    if (openedFilePaths.length === 0 || openedFileLoading) {
      return;
    }

    const loadOpenedFiles = async () => {
      const filePaths = consumeOpenedFilePaths();
      if (filePaths.length === 0) {
        return;
      }
      try {
        const loadedFiles = (
          await Promise.all(
            filePaths.map(async (filePath) => {
              try {
                const fileData =
                  await fileOpenService.readFileAsArrayBuffer(filePath);
                if (!fileData) return null;

                const file = new File(
                  [fileData.arrayBuffer],
                  fileData.fileName,
                  {
                    type: "application/pdf",
                  },
                );

                console.log("[Desktop] Loaded file:", fileData.fileName);
                pendingFilePathMappings.set(file, filePath);
                return file;
              } catch (error) {
                console.error(
                  "[Desktop] Failed to load file:",
                  filePath,
                  error,
                );
                return null;
              }
            }),
          )
        ).filter((file): file is File => Boolean(file));

        if (loadedFiles.length > 0) {
          await addFiles(loadedFiles, { selectFiles: true });

          console.log(
            `[Desktop] ${loadedFiles.length} opened file(s) added to FileContext`,
          );
        }
      } catch (error) {
        console.error("[Desktop] Failed to load opened files:", error);
      } finally {
        endLoadingLaunchFiles();
      }
    };

    loadOpenedFiles();
  }, [openedFilePaths, openedFileLoading, addFiles, consumeOpenedFilePaths]);
}

export function useSetupCompletion(): (completed: boolean) => void {
  const [, setSetupComplete] = useState(false);

  return (completed: boolean) => {
    setSetupComplete(completed);
  };
}
