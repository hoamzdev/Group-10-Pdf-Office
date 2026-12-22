import { useCallback, useContext } from "react";
import { useTranslation } from "react-i18next";
import { alert as showAlert } from "@editor/components/toast";
import {
  useAllFiles,
  useFileSelection,
  useFileSelectors,
} from "@editor/contexts/FileContext";
import { useNavigationState } from "@editor/contexts/NavigationContext";
import { ViewerContext, useViewer } from "@editor/contexts/ViewerContext";
import { useWorkbenchBar } from "@editor/contexts/WorkbenchBarContext";
import { useCommitEditsBeforeSave } from "@editor/hooks/useCommitEditsBeforeSave";
import {
  useSaveStoredFile,
  type SaveStoredFile,
} from "@editor/hooks/useSaveStoredFile";
import {
  downloadFile as downloadRaw,
  SAVES_TO_DISK,
} from "@editor/services/downloadService";
import { downloadFileWithPolicy } from "@editor/services/exportWithPolicy";
import { enforceExportPolicies } from "@editor/services/policyExport";
import { isHVHFile, type HVHFileStub } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";

async function enforcedViewerFile(
  buffer: ArrayBuffer,
  stub: HVHFileStub,
): Promise<File> {
  const file = new File([buffer], stub.name, { type: "application/pdf" });
  const [enforced] = await enforceExportPolicies([file], [stub.id]);
  return enforced ?? file;
}

export interface WorkbenchSave {
  
  targetIds: string[];
  targetStubs: HVHFileStub[];
  saver: SaveStoredFile;
  
  save: () => Promise<void>;
  
  saveCopy: () => Promise<void>;
  
  viewerFileFor: (stub: HVHFileStub) => Promise<File | undefined>;
  filesForDrive: () => Promise<File[]>;
}

export function useWorkbenchSave(): WorkbenchSave {
  const { t } = useTranslation();
  const { workbench: currentView } = useNavigationState();
  const viewerContext = useContext(ViewerContext);
  const { activeFileId } = useViewer();
  const { viewFileActions } = useWorkbenchBar();
  const selectors = useFileSelectors();
  const { selectedFiles, selectedFileIds } = useFileSelection();
  const { files: activeFiles } = useAllFiles();
  const saver = useSaveStoredFile();

  const allFileIds = activeFiles.filter(isHVHFile).map((f) => f.fileId);
  let targetIds: string[];
  if (currentView === "viewer") targetIds = activeFileId ? [activeFileId] : [];
  else if (currentView === "pageEditor" || selectedFileIds.length === 0)
    targetIds = allFileIds;
  else targetIds = selectedFileIds;
  const targetStubs = selectors.getHVHFileStubs(targetIds as FileId[]);
  
  const savesHome =
    SAVES_TO_DISK ||
    targetStubs.some((stub) => saver.targetFor(stub) || stub.localFilePath);

  const handleExportAll = useCallback(
    async (forceNewFile = false) => {
      if (currentView === "viewer") {
        const fileToExport =
          activeFiles.find(
            (file) => isHVHFile(file) && file.fileId === activeFileId,
          ) ?? activeFiles[0];
        if (!fileToExport) return;
        const stub = isHVHFile(fileToExport)
          ? selectors.getHVHFileStub(fileToExport.fileId)
          : undefined;

        if (stub && savesHome && !forceNewFile) {
          await saver.saveStoredFile(stub, selectors.getFile(stub.id));
          return;
        }
        const buffer = await viewerContext?.exportActions?.saveAsCopy?.();
        if (!buffer) return;
        if (stub) {
          const file = new File([buffer], stub.name, {
            type: "application/pdf",
          });
          const save = forceNewFile
            ? saver.saveLocalCopy
            : saver.saveStoredFile;
          await save(stub, file);
          return;
        }
        try {
          await downloadFileWithPolicy({
            data: new Blob([buffer], { type: "application/pdf" }),
            filename: fileToExport.name,
          });
        } catch (error) {
          console.error("[WorkbenchSave] Failed to export viewer file:", error);
        }
        return;
      }

      const viewExport = await viewFileActions?.getExportFiles?.({
        commitEdits: !forceNewFile && savesHome,
      });
      if (viewExport === null) return;
      let filesToExport: File[];
      let stubs: (HVHFileStub | undefined)[];
      if (viewExport) {
        filesToExport = viewExport.map((entry) => entry.file);
        stubs = viewExport.map((entry) => {
          if (entry.stub) return entry.stub;
          return entry.fileId
            ? selectors.getHVHFileStub(entry.fileId)
            : undefined;
        });
      } else {
        filesToExport = selectedFiles.length > 0 ? selectedFiles : activeFiles;
        stubs = filesToExport.map((file) =>
          isHVHFile(file) ? selectors.getHVHFileStub(file.fileId) : undefined,
        );
      }

      let enforced: File[];
      try {
        enforced = await enforceExportPolicies(
          filesToExport,
          stubs.map((s) => s?.id),
        );
      } catch (error) {

        showAlert({
          alertType: "error",
          title: t("fileEditor.saveFailed", "Save failed"),
          body: error instanceof Error ? error.message : String(error),
          privateBody: true,
          expandable: false,
        });
        return;
      }

      for (let idx = 0; idx < filesToExport.length; idx++) {
        const file = filesToExport[idx];
        const stub = stubs[idx];
        if (stub) {
          const save = forceNewFile
            ? saver.saveLocalCopy
            : saver.saveStoredFile;
          const outcome = await save(stub, enforced[idx], {
            policiesEnforced: true,
          });
          if (outcome === "cancelled") break;
          continue;
        }
        try {
          const result = await downloadRaw({
            data: enforced[idx],
            filename: file.name,
          });
          if (result.cancelled) break;
        } catch (error) {
          console.error(
            "[WorkbenchSave] Failed to export file:",
            file.name,
            error,
          );
        }
      }
    },
    [
      currentView,
      selectedFiles,
      activeFiles,
      activeFileId,
      viewerContext,
      viewFileActions,
      selectors,
      saver,
      savesHome,
      t,
    ],
  );

  const viewerFileFor = useCallback(
    async (stub: HVHFileStub): Promise<File | undefined> => {
      if (currentView !== "viewer") return undefined;
      const buffer = await viewerContext?.exportActions?.saveAsCopy?.();
      return buffer ? enforcedViewerFile(buffer, stub) : undefined;
    },
    [currentView, viewerContext],
  );

  const save = useCommitEditsBeforeSave(() => handleExportAll(), {
    commitEdits: savesHome && !viewFileActions?.getExportFiles,
  });
  const saveCopy = useCallback(() => handleExportAll(true), [handleExportAll]);

  const filesForDrive = async (): Promise<File[]> => {
    if (currentView === "viewer") {
      const stub = targetStubs[0];
      if (!stub) return [];
      const file = await viewerFileFor(stub);
      if (!file)
        throw new Error(
          t(
            "googleDrive.exportFailed",
            "Không xuất được nội dung đang chỉnh sửa. Hãy thử lại.",
          ),
        );
      return [file];
    }
    const viewExport = await viewFileActions?.getExportFiles?.({
      commitEdits: false,
    });
    if (viewExport === null) return [];
    const files = viewExport
      ? viewExport.map((entry) => entry.file)
      : selectedFiles.length > 0
        ? selectedFiles
        : activeFiles;
    const ids = viewExport
      ? viewExport.map((entry) => entry.stub?.id ?? entry.fileId)
      : files.map((file) => (isHVHFile(file) ? file.fileId : undefined));
    return enforceExportPolicies(files, ids);
  };

  return {
    targetIds,
    targetStubs,
    saver,
    save,
    saveCopy,
    viewerFileFor,
    filesForDrive,
  };
}
