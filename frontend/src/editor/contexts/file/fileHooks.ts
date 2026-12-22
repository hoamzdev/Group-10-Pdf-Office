

import { useContext, useLayoutEffect, useMemo, useRef } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/shim/with-selector.js";
import {
  FileStoreContext,
  FileActionsContext,
  FileStateStore,
  FileContextStateValue,
  FileContextActionsValue,
} from "@editor/contexts/file/contexts";
import {
  HVHFileStub,
  HVHFile,
  FileContextState,
  FileContextSelectors,
} from "@editor/types/fileContext";
import { FileId } from "@editor/types/file";

const GUARD_MISUSE = process.env.NODE_ENV !== "production";

export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    a === null ||
    typeof b !== "object" ||
    b === null
  ) {
    return false;
  }
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every((key) =>
    Object.is(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
    ),
  );
}

function useFileStore(): FileStateStore {
  const store = useContext(FileStoreContext);
  if (!store) {
    throw new Error("File hooks must be used within a FileContextProvider");
  }
  return store;
}

export function useFileSelector<T>(
  selector: (state: FileContextState) => T,
  isEqual?: (a: T, b: T) => boolean,
): T {
  const store = useFileStore();
  return useSyncExternalStoreWithSelector(
    store.subscribe,
    store.getState,
    store.getState,
    selector,
    isEqual,
  );
}

const SELECTION_SELECTORS: ReadonlyArray<keyof FileContextSelectors> = [
  "getSelectedFiles",
  "getSelectedHVHFileStubs",
];

function guardSelectors(
  selectors: FileContextSelectors,
  isRendering: () => boolean,
  hookName: string,
  keys?: ReadonlyArray<keyof FileContextSelectors>,
): FileContextSelectors {
  const guardedKeys =
    keys ?? (Object.keys(selectors) as Array<keyof FileContextSelectors>);
  const guarded: Record<string, unknown> = { ...selectors };
  for (const key of guardedKeys) {
    const original = selectors[key] as unknown as (
      ...args: unknown[]
    ) => unknown;
    guarded[key] = (...args: unknown[]) => {
      if (isRendering()) {
        console.error(
          `[${hookName}] ${key}() was called during render. This read doesn't ` +
            "subscribe to the state it depends on, so the UI can go stale — use " +
            "useFileSelector / useFileSelection / useAllFiles for render-time data.",
        );
      }
      return original(...args);
    };
  }
  return guarded as unknown as FileContextSelectors;
}

function useGuardedSelectors(
  selectors: FileContextSelectors,
  hookName: string,
  keys?: ReadonlyArray<keyof FileContextSelectors>,
): FileContextSelectors {

  const renderPhase = useRef(false);
  renderPhase.current = GUARD_MISUSE;
  useLayoutEffect(() => {
    renderPhase.current = false;
  });
  return useMemo(
    () =>
      GUARD_MISUSE
        ? guardSelectors(selectors, () => renderPhase.current, hookName, keys)
        : selectors,
    [selectors, hookName, keys],
  );
}

export function useFileSelectors(): FileContextSelectors {
  const { selectors } = useFileStore();
  return useGuardedSelectors(selectors, "useFileSelectors");
}

export function useFileIndex(fileId: string | null | undefined): number {

  const { selectors } = useFileStore();
  return useFileSelector((s) => {
    if (!fileId) return 0;
    const index = selectors
      .getFiles(s.files.ids)
      .findIndex((file) => file.fileId === fileId);
    return index >= 0 ? index : 0;
  });
}

export function useFileState(): FileContextStateValue {
  const store = useFileStore();
  const state = useFileSelector((s) => s);

  return useMemo(
    () => ({ state, selectors: store.selectors }),
    [state, store.selectors],
  );
}

export function useFileActions(): FileContextActionsValue {
  const context = useContext(FileActionsContext);
  if (!context) {
    throw new Error("useFileActions must be used within a FileContextProvider");
  }
  return context;
}

export function useCurrentFile(): { file?: File; record?: HVHFileStub } {
  const { selectors } = useFileStore();
  const { primaryFileId, record } = useFileSelector(
    (s) => ({
      primaryFileId: s.files.ids[0],
      record: s.files.ids[0] ? s.files.byId[s.files.ids[0]] : undefined,
    }),
    shallowEqual,
  );

  return useMemo(
    () => ({
      file: primaryFileId ? selectors.getFile(primaryFileId) : undefined,
      record,
    }),
    [primaryFileId, record, selectors],
  );
}

export function useFileSelection() {
  const { selectors } = useFileStore();
  const { actions } = useFileActions();
  const selectedFileIds = useFileSelector((s) => s.ui.selectedFileIds);
  const selectedPageNumbers = useFileSelector((s) => s.ui.selectedPageNumbers);

  const selectedStubs = useFileSelector(
    (s) => s.ui.selectedFileIds.map((id) => s.files.byId[id]),
    shallowEqual,
  );

  const selectedFiles = useMemo(() => {
    return selectors.getSelectedFiles();
  }, [selectedFileIds, selectedStubs, selectors]);

  return useMemo(
    () => ({
      selectedFiles,
      selectedFileIds,
      selectedPageNumbers,
      setSelectedFiles: actions.setSelectedFiles,
      setSelectedPages: actions.setSelectedPages,
      clearSelections: actions.clearSelections,
    }),
    [
      selectedFiles,
      selectedFileIds,
      selectedPageNumbers,
      actions.setSelectedFiles,
      actions.setSelectedPages,
      actions.clearSelections,
    ],
  );
}

export function useFileManagement() {
  const { actions } = useFileActions();

  return useMemo(
    () => ({
      addFiles: actions.addFiles,
      removeFiles: actions.removeFiles,
      clearAllFiles: actions.clearAllFiles,
      updateHVHFileStub: actions.updateHVHFileStub,
      reorderFiles: actions.reorderFiles,
    }),
    [actions],
  );
}

export function useFileUI() {
  const { actions } = useFileActions();
  const ui = useFileSelector(
    (s) => ({
      isProcessing: s.ui.isProcessing,
      processingProgress: s.ui.processingProgress,
      hasUnsavedChanges: s.ui.hasUnsavedChanges,
    }),
    shallowEqual,
  );

  return useMemo(
    () => ({
      ...ui,
      setProcessing: actions.setProcessing,
      setUnsavedChanges: actions.setHasUnsavedChanges,
    }),
    [ui, actions],
  );
}

export function useHVHFileStub(fileId: FileId): {
  file?: File;
  record?: HVHFileStub;
} {
  const { selectors } = useFileStore();
  const record = useFileSelector((s) => s.files.byId[fileId]);

  return useMemo(
    () => ({
      file: selectors.getFile(fileId),
      record,
    }),
    [fileId, record, selectors],
  );
}

export function useAllFiles(): {
  files: HVHFile[];
  fileStubs: HVHFileStub[];
  fileIds: FileId[];
} {
  const { selectors } = useFileStore();
  const files = useFileSelector((s) => s.files);

  return useMemo(
    () => ({
      files: selectors.getFiles(files.ids),
      fileStubs: selectors.getHVHFileStubs(files.ids),
      fileIds: files.ids,
    }),
    [files, selectors],
  );
}

export function useSelectedFiles(): {
  selectedFiles: HVHFile[];
  selectedFileStubs: HVHFileStub[];
  selectedFileIds: FileId[];
} {
  const { selectors } = useFileStore();
  const selectedFileIds = useFileSelector((s) => s.ui.selectedFileIds);
  
  const selectedStubs = useFileSelector(
    (s) => s.ui.selectedFileIds.map((id) => s.files.byId[id]),
    shallowEqual,
  );

  return useMemo(
    () => ({
      selectedFiles: selectors.getSelectedFiles(),
      selectedFileStubs: selectors.getSelectedHVHFileStubs(),
      selectedFileIds,
    }),
    [selectedFileIds, selectedStubs, selectors],
  );
}

export function useFileContext() {
  const store = useFileStore();
  const { actions } = useFileActions();
  const { files, pinnedFiles } = useFileSelector(
    (s) => ({ files: s.files, pinnedFiles: s.pinnedFiles }),
    shallowEqual,
  );

  const selectors = useGuardedSelectors(
    store.selectors,
    "useFileContext",
    SELECTION_SELECTORS,
  );

  return useMemo(() => {
    return {
      
      trackBlobUrl: actions.trackBlobUrl,
      scheduleCleanup: actions.scheduleCleanup,
      setUnsavedChanges: actions.setHasUnsavedChanges,

      addFiles: actions.addFiles,
      consumeFiles: actions.consumeFiles,
      undoConsumeFiles: actions.undoConsumeFiles,
      recordOperation: (_fileId: FileId, _operation: unknown) => {}, // Operation tracking not implemented
      markOperationApplied: (_fileId: FileId, _operationId: string) => {}, // Operation tracking not implemented
      markOperationFailed: (
        _fileId: FileId,
        _operationId: string,
        _error: string,
      ) => {}, // Operation tracking not implemented
      
      findFileId: (file: File) => {
        const { files: liveFiles } = store.getState();
        return liveFiles.ids.find((id) => {
          const record = liveFiles.byId[id];
          return (
            record &&
            record.name === file.name &&
            record.size === file.size &&
            record.lastModified === file.lastModified
          );
        });
      },

      pinnedFiles,
      pinFile: actions.pinFile,
      unpinFile: actions.unpinFile,
      isFilePinned: selectors.isFilePinned,

      activeFiles: selectors.getFiles(files.ids),
      openEncryptedUnlockPrompt: actions.openEncryptedUnlockPrompt,

      actions,
      selectors,
    };
  }, [files, pinnedFiles, actions, store, selectors]);
}
