import { useEffect, useCallback, useRef } from "react";
import { useEndpointEnabled } from "@editor/hooks/useEndpointConfig";
import { useViewScopedFiles } from "@editor/hooks/tools/shared/useViewScopedFiles";
import { BaseToolProps } from "@editor/types/tool";
import { ToolOperationHook } from "@editor/hooks/tools/shared/useToolOperation";
import { BaseParametersHook } from "@editor/hooks/tools/shared/useBaseParameters";
import { HVHFile } from "@editor/types/fileContext";
import { usePdfAccess } from "@editor/hooks/usePdfAccess";

interface BaseToolReturn<
  TParams,
  TParamsHook extends BaseParametersHook<TParams>,
> {
  
  selectedFiles: HVHFile[];

  params: TParamsHook;
  operation: ToolOperationHook<TParams>;

  endpointEnabled: boolean | null;
  endpointLoading: boolean;

  handleExecute: () => Promise<void>;
  handleThumbnailClick: (file: File) => void;
  handleSettingsReset: () => void;
  handleUndo: () => Promise<void>;

  hasFiles: boolean;
  hasResults: boolean;
  settingsCollapsed: boolean;
}

export function useBaseTool<
  TParams,
  TParamsHook extends BaseParametersHook<TParams>,
>(
  toolName: string,
  useParams: () => TParamsHook,
  useOperation: () => ToolOperationHook<TParams>,
  props: BaseToolProps,
  options?: {
    minFiles?: number;
    
    ignoreViewerScope?: boolean;
    
    skipResetParamsOnFirstFiles?: boolean;
  },
): BaseToolReturn<TParams, TParamsHook> {
  const minFiles = options?.minFiles ?? 1;
  const ignoreViewerScope = options?.ignoreViewerScope ?? false;
  const skipResetParamsOnFirstFiles =
    options?.skipResetParamsOnFirstFiles ?? false;
  const { onPreviewFile, onComplete, onError } = props;

  const viewerScopedFiles = useViewScopedFiles(ignoreViewerScope);

  const effectiveFiles = viewerScopedFiles;

  const previousFileCount = useRef(effectiveFiles.length);

  const skipNextSelectionResetRef = useRef(false);
  const previousSelectionRef = useRef<string>("");

  const params = useParams();
  const operation = useOperation();

  const { enabled: endpointEnabled, loading: endpointLoading } =
    useEndpointEnabled(params.getEndpointName());

  usePdfAccess(undefined);
  
  const selectedFiles =
    operation.getEligibleFiles?.(params.parameters, effectiveFiles) ??
    effectiveFiles;
  const hasFiles = selectedFiles.length >= minFiles;
  const hasResults =
    operation.files.length > 0 || operation.downloadUrl !== null;
  const settingsCollapsed = !hasFiles || hasResults;

  useEffect(() => {
    operation.resetResults();
    onPreviewFile?.(null);
  }, [params.parameters]);

  useEffect(() => {
    if (hasResults) {
      skipNextSelectionResetRef.current = true;
    }
  }, [hasResults]);

  useEffect(() => {
    if (effectiveFiles.length === 0) return;

    const currentSelection = effectiveFiles
      .map((f) => f.fileId)
      .sort()
      .join(",");

    if (currentSelection === previousSelectionRef.current) return;

    if (skipNextSelectionResetRef.current) {
      skipNextSelectionResetRef.current = false;
      previousSelectionRef.current = currentSelection;
      return;
    }

    previousSelectionRef.current = currentSelection;
    operation.resetResults();
    onPreviewFile?.(null);
  }, [effectiveFiles]);

  useEffect(() => {
    const currentFileCount = effectiveFiles.length;
    const prevFileCount = previousFileCount.current;

    if (
      prevFileCount === 0 &&
      currentFileCount > 0 &&
      !skipResetParamsOnFirstFiles
    ) {
      params.resetParameters();
    }

    previousFileCount.current = currentFileCount;
  }, [effectiveFiles.length, skipResetParamsOnFirstFiles]);

  const handleExecute = useCallback(async () => {
    if (!hasFiles) return;
    try {
      await operation.executeOperation(params.parameters, effectiveFiles);
      if (operation.files && onComplete) {
        onComplete(operation.files);
      }
    } catch (error) {
      if (onError) {
        const message =
          error instanceof Error
            ? error.message
            : `${toolName} operation failed`;
        onError(message);
      }
    }
  }, [
    operation,
    params.parameters,
    effectiveFiles,
    hasFiles,
    onComplete,
    onError,
    toolName,
  ]);

  const handleThumbnailClick = useCallback(
    (file: File) => {
      onPreviewFile?.(file);
      sessionStorage.setItem("previousMode", toolName);
    },
    [onPreviewFile, toolName],
  );

  const handleSettingsReset = useCallback(() => {
    skipNextSelectionResetRef.current = false;
    operation.resetResults();
    onPreviewFile?.(null);
  }, [operation, onPreviewFile]);

  const handleUndo = useCallback(async () => {
    await operation.undoOperation();
    onPreviewFile?.(null);
  }, [operation, onPreviewFile]);

  return {
    
    selectedFiles,

    params,
    operation,

    endpointEnabled,
    endpointLoading,
    
    handleExecute,
    handleThumbnailClick,
    handleSettingsReset,
    handleUndo,

    hasFiles,
    hasResults,
    settingsCollapsed,
  };
}
