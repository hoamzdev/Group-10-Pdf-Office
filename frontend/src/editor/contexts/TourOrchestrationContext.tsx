import React, { createContext, useContext, useCallback, useRef } from "react";
import { BASE_PATH } from "@editor/constants/app";
import { useFileHandler } from "@editor/hooks/useFileHandler";
import { useFilesModalContext } from "@editor/contexts/FilesModalContext";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { useAllFiles, useFileManagement } from "@editor/contexts/FileContext";
import { HVHFile } from "@editor/types/fileContext";
import { fileStorage } from "@editor/services/fileStorage";

interface TourOrchestrationContextType {
  
  saveWorkbenchState: () => void;
  restoreWorkbenchState: () => Promise<void>;

  backToAllTools: () => void;

  selectCropTool: () => void;

  loadSampleFile: () => Promise<void>;

  switchToViewer: () => void;
  switchToPageEditor: () => void;
  switchToActiveFiles: () => void;

  selectFirstFile: () => void;
  pinFile: () => void;
  revealFileCardHoverMenu: () => void;

  modifyCropSettings: () => void;

  executeTool: () => void;
}

const TourOrchestrationContext = createContext<
  TourOrchestrationContextType | undefined
>(undefined);

export const TourOrchestrationProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { addFiles } = useFileHandler();
  const { closeFilesModal } = useFilesModalContext();
  const { actions: navActions } = useNavigationActions();
  const { handleToolSelect, handleBackToTools } = useToolWorkflow();
  const { files } = useAllFiles();
  const { clearAllFiles } = useFileManagement();

  const savedFilesRef = useRef<HVHFile[]>([]);

  const filesRef = useRef<HVHFile[]>(files);
  React.useEffect(() => {
    filesRef.current = files;
  }, [files]);

  const saveWorkbenchState = useCallback(() => {
    
    const currentFiles = filesRef.current;
    console.log("Saving workbench state, files count:", currentFiles.length);
    savedFilesRef.current = [...currentFiles];
    
    clearAllFiles();
  }, [clearAllFiles]);

  const restoreWorkbenchState = useCallback(async () => {
    console.log(
      "Restoring workbench state, saved files count:",
      savedFilesRef.current.length,
    );

    handleBackToTools();

    clearAllFiles();

    const currentFiles = filesRef.current;
    if (currentFiles.length > 0) {
      try {
        await Promise.all(
          currentFiles.map((file) =>
            fileStorage.deleteHVHFile(file.fileId),
          ),
        );
        console.log(`Deleted ${currentFiles.length} file(s) from storage`);
      } catch (error) {
        console.error("Failed to delete files from storage:", error);
      }
    }

    if (savedFilesRef.current.length > 0) {
      
      const filesToRestore = await Promise.all(
        savedFilesRef.current.map(async (sf) => {
          const buffer = await sf.arrayBuffer();
          return new File([buffer], sf.name, {
            type: sf.type,
            lastModified: sf.lastModified,
          });
        }),
      );
      console.log(
        "Restoring files:",
        filesToRestore.map((f) => f.name),
      );
      await addFiles(filesToRestore);
      savedFilesRef.current = [];
    }
  }, [clearAllFiles, addFiles, handleBackToTools]);

  const backToAllTools = useCallback(() => {
    handleBackToTools();
  }, [handleBackToTools]);

  const selectCropTool = useCallback(() => {
    handleToolSelect("crop");
  }, [handleToolSelect]);

  const loadSampleFile = useCallback(async () => {
    try {
      
      closeFilesModal();
      const response = await fetch(`${BASE_PATH}/samples/Sample.pdf`);
      const blob = await response.blob();
      const file = new File([blob], "Sample.pdf", { type: "application/pdf" });

      await addFiles([file]);
      closeFilesModal();
    } catch (error) {
      console.error("Failed to load sample file:", error);
    }
  }, [addFiles, closeFilesModal]);

  const switchToViewer = useCallback(() => {
    navActions.setWorkbench("viewer");
  }, [navActions]);

  const switchToPageEditor = useCallback(() => {
    navActions.setWorkbench("pageEditor");
  }, [navActions]);

  const switchToActiveFiles = useCallback(() => {
    navActions.setWorkbench("fileEditor");
  }, [navActions]);

  const selectFirstFile = useCallback(() => {

    const firstFileCard = document.querySelector(
      '[data-tour="file-card-checkbox"]',
    ) as HTMLElement;
    if (firstFileCard) {
      
      const isSelected = firstFileCard.getAttribute("data-selected") === "true";
      
      if (!isSelected) {
        firstFileCard.click();
      }
    }
  }, []);

  const pinFile = useCallback(() => {
    
    const pinButton = document.querySelector(
      '[data-tour="file-card-pin"]',
    ) as HTMLElement;
    if (pinButton) {
      pinButton.click();
    }
  }, []);

  const modifyCropSettings = useCallback(() => {
    
    const event = new CustomEvent("tour:setCropArea", {
      detail: {
        x: 80,
        y: 435,
        width: 440,
        height: 170,
      },
    });
    window.dispatchEvent(event);
  }, []);

  const revealFileCardHoverMenu = useCallback(() => {

    const menu = document.querySelector(
      '[data-hover-action-menu-mode="cssHover"]',
    ) as HTMLElement | null;
    if (menu) {
      menu.setAttribute("data-force-visible", "true");
      window.dispatchEvent(new Event("resize"));
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }
  }, []);

  const executeTool = useCallback(() => {
    
    const runButton = document.querySelector(
      '[data-tour="run-button"]',
    ) as HTMLElement;
    if (runButton) {
      runButton.click();
    }
  }, []);

  const value: TourOrchestrationContextType = {
    saveWorkbenchState,
    restoreWorkbenchState,
    backToAllTools,
    selectCropTool,
    loadSampleFile,
    switchToViewer,
    switchToPageEditor,
    switchToActiveFiles,
    selectFirstFile,
    pinFile,
    revealFileCardHoverMenu,
    modifyCropSettings,
    executeTool,
  };

  return (
    <TourOrchestrationContext.Provider value={value}>
      {children}
    </TourOrchestrationContext.Provider>
  );
};

export const useTourOrchestration = (): TourOrchestrationContextType => {
  const context = useContext(TourOrchestrationContext);
  if (!context) {
    throw new Error(
      "useTourOrchestration must be used within TourOrchestrationProvider",
    );
  }
  return context;
};
