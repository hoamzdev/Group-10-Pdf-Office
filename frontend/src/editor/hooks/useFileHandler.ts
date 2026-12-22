import { useCallback } from "react";
import { useFileActions } from "@editor/contexts/FileContext";
import type { HVHFile, HVHFileStub } from "@editor/types/fileContext";

export const useFileHandler = () => {
  const { actions } = useFileActions();

  const addFiles = useCallback(
    async (
      files: File[],
      options: {
        insertAfterPageId?: string;
        selectFiles?: boolean;
        
        skipWorkspaceDispatch?: boolean;
        
        autoUnzip?: boolean;
        
        skipUploadTracking?: boolean;
        
        folderId?: string;
        
        presetClassification?: {
          labels: string[];
          confidence: HVHFileStub["classificationConfidence"];
        };
        
        skipMetadataHydration?: boolean;
      } = {},
    ): Promise<HVHFile[]> => {
      
      const mergedOptions = { selectFiles: true, ...options };
      
      const result = await actions.addFiles(files, mergedOptions);
      return result;
    },
    [actions.addFiles],
  );

  return {
    addFiles,
  };
};
