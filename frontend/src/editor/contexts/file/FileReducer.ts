

import { FileId } from "@editor/types/file";
import {
  FileContextState,
  FileContextAction,
  HVHFileStub,
} from "@editor/types/fileContext";

export const initialFileContextState: FileContextState = {
  files: {
    ids: [],
    byId: {},
  },
  pinnedFiles: new Set(),
  ui: {
    selectedFileIds: [],
    selectedPageNumbers: [],
    isProcessing: false,
    processingProgress: 0,
    hasUnsavedChanges: false,
    errorFileIds: [],
  },
};

function processFileSwap(
  state: FileContextState,
  filesToRemove: FileId[],
  filesToAdd: HVHFileStub[],
): FileContextState {
  
  const unpinnedRemoveIds = filesToRemove.filter(
    (id) => !state.pinnedFiles.has(id),
  );
  const remainingIds = state.files.ids.filter(
    (id) => !unpinnedRemoveIds.includes(id),
  );

  const newById = { ...state.files.byId };
  unpinnedRemoveIds.forEach((id) => {
    delete newById[id];
  });

  const addedIds: FileId[] = [];
  filesToAdd.forEach((record) => {
    if (!newById[record.id]) {
      addedIds.push(record.id);
      newById[record.id] = record;
    }
  });

  const validSelectedFileIds = state.ui.selectedFileIds.filter(
    (id) => !unpinnedRemoveIds.includes(id),
  );
  const newSelectedFileIds = [...validSelectedFileIds, ...addedIds];

  return {
    ...state,
    files: {
      ids: [...addedIds, ...remainingIds],
      byId: newById,
    },
    ui: {
      ...state.ui,
      selectedFileIds: newSelectedFileIds,
    },
  };
}

function processFileSwapInPlace(
  state: FileContextState,
  filesToRemove: FileId[],
  filesToAdd: HVHFileStub[],
): FileContextState {
  const unpinnedRemoveIds = filesToRemove.filter(
    (id) => !state.pinnedFiles.has(id),
  );
  const removeSet = new Set(unpinnedRemoveIds);

  const inputPresent = state.files.ids.some((id) => removeSet.has(id));
  if (!inputPresent) return state;

  const newById = { ...state.files.byId };
  unpinnedRemoveIds.forEach((id) => {
    delete newById[id];
  });

  const addedIds: FileId[] = [];
  filesToAdd.forEach((record) => {
    if (!newById[record.id]) {
      addedIds.push(record.id);
      newById[record.id] = record;
    }
  });

  const firstIdx = state.files.ids.findIndex((id) => removeSet.has(id));
  const withoutInputs = state.files.ids.filter((id) => !removeSet.has(id));
  const newIds =
    firstIdx === -1
      ? [...withoutInputs, ...addedIds]
      : [
          ...withoutInputs.slice(0, firstIdx),
          ...addedIds,
          ...withoutInputs.slice(firstIdx),
        ];

  const inputWasSelected = filesToRemove.some((id) =>
    state.ui.selectedFileIds.includes(id),
  );
  const validSelectedFileIds = state.ui.selectedFileIds.filter(
    (id) => !removeSet.has(id),
  );
  const newSelectedFileIds = inputWasSelected
    ? [...validSelectedFileIds, ...addedIds]
    : validSelectedFileIds;

  return {
    ...state,
    files: {
      ids: newIds,
      byId: newById,
    },
    ui: {
      ...state.ui,
      selectedFileIds: newSelectedFileIds,
    },
  };
}

export function fileContextReducer(
  state: FileContextState,
  action: FileContextAction,
): FileContextState {
  switch (action.type) {
    case "ADD_FILES": {
      const { hvhFileStubs } = action.payload;
      const newIds: FileId[] = [];
      const newById: Record<FileId, HVHFileStub> = { ...state.files.byId };

      hvhFileStubs.forEach((record) => {
        
        if (!newById[record.id]) {
          newIds.push(record.id);
          newById[record.id] = record;
        }
      });

      return {
        ...state,
        files: {
          ids: [...state.files.ids, ...newIds],
          byId: newById,
        },
      };
    }

    case "REMOVE_FILES": {
      const { fileIds } = action.payload;
      const remainingIds = state.files.ids.filter(
        (id) => !fileIds.includes(id),
      );
      
      const validSelectedFileIds = state.ui.selectedFileIds.filter(
        (id) => !fileIds.includes(id),
      );

      const removedFromWorkbench =
        remainingIds.length !== state.files.ids.length ||
        fileIds.some((id) => id in state.files.byId);
      const deselected =
        validSelectedFileIds.length !== state.ui.selectedFileIds.length;
      if (!removedFromWorkbench && !deselected) return state;

      const newById = { ...state.files.byId };

      fileIds.forEach((id) => {
        delete newById[id];
      });

      return {
        ...state,
        files: removedFromWorkbench
          ? { ids: remainingIds, byId: newById }
          : state.files,
        ui: deselected
          ? { ...state.ui, selectedFileIds: validSelectedFileIds }
          : state.ui,
      };
    }

    case "UPDATE_FILE_RECORD": {
      const { id, updates } = action.payload;
      const existingRecord = state.files.byId[id];

      if (!existingRecord) {
        return state; 
      }

      const updatedRecord = {
        ...existingRecord,
        ...updates,
      };

      return {
        ...state,
        files: {
          ...state.files,
          byId: {
            ...state.files.byId,
            [id]: updatedRecord,
          },
        },
      };
    }

    case "REORDER_FILES": {
      const { orderedFileIds } = action.payload;

      const validIds = orderedFileIds.filter((id) => state.files.byId[id]);

      const selectedFileIds = orderedFileIds.filter((id) =>
        state.ui.selectedFileIds.includes(id),
      );

      return {
        ...state,
        files: {
          ...state.files,
          ids: validIds,
        },
        ui: {
          ...state.ui,
          selectedFileIds,
        },
      };
    }

    case "SET_SELECTED_FILES": {
      const { fileIds } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedFileIds: fileIds,
        },
      };
    }

    case "ADD_SELECTED_FILES": {
      const { fileIds } = action.payload;
      const selectedFileIds = Array.from(
        new Set([...state.ui.selectedFileIds, ...fileIds]),
      );
      const selectionUnchanged =
        selectedFileIds.length === state.ui.selectedFileIds.length &&
        selectedFileIds.every(
          (fileId, index) => fileId === state.ui.selectedFileIds[index],
        );
      if (selectionUnchanged) return state;
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedFileIds,
        },
      };
    }

    case "SET_SELECTED_PAGES": {
      const { pageNumbers } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedPageNumbers: pageNumbers,
        },
      };
    }

    case "CLEAR_SELECTIONS": {
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedFileIds: [],
          selectedPageNumbers: [],
        },
      };
    }

    case "SET_PROCESSING": {
      const { isProcessing, progress } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          isProcessing,
          processingProgress: progress,
        },
      };
    }

    case "SET_UNSAVED_CHANGES": {
      return {
        ...state,
        ui: {
          ...state.ui,
          hasUnsavedChanges: action.payload.hasChanges,
        },
      };
    }

    case "MARK_FILE_ERROR": {
      const { fileId } = action.payload;
      if (state.ui.errorFileIds.includes(fileId)) return state;
      return {
        ...state,
        ui: { ...state.ui, errorFileIds: [...state.ui.errorFileIds, fileId] },
      };
    }

    case "CLEAR_FILE_ERROR": {
      const { fileId } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          errorFileIds: state.ui.errorFileIds.filter((id) => id !== fileId),
        },
      };
    }

    case "CLEAR_ALL_FILE_ERRORS": {
      return {
        ...state,
        ui: { ...state.ui, errorFileIds: [] },
      };
    }

    case "PIN_FILE": {
      const { fileId } = action.payload;
      const newPinnedFiles = new Set(state.pinnedFiles);
      newPinnedFiles.add(fileId);

      return {
        ...state,
        pinnedFiles: newPinnedFiles,
      };
    }

    case "UNPIN_FILE": {
      const { fileId } = action.payload;
      const newPinnedFiles = new Set(state.pinnedFiles);
      newPinnedFiles.delete(fileId);

      return {
        ...state,
        pinnedFiles: newPinnedFiles,
      };
    }

    case "CONSUME_FILES": {
      const { inputFileIds, outputHVHFileStubs, silent } = action.payload;

      const sourceFileIds = Array.from(
        new Set(
          inputFileIds.flatMap((id) => [
            id,
            ...(state.files.byId[id]?.sourceFileIds ?? []),
          ]),
        ),
      );

      const inputStubs = inputFileIds.map((id) => state.files.byId[id]);
      const verdictDonor =
        inputStubs.find(
          (s) => s?.classificationLabels && s.classificationLabels.length > 0,
        ) ?? inputStubs.find((s) => s?.classificationLabels !== undefined);

      const provenancedOutputs = outputHVHFileStubs.map((stub) => ({
        ...stub,
        derivedFromTool: true,
        sourceFileIds,
        ...(stub.classificationLabels === undefined && verdictDonor
          ? {
              classificationLabels: verdictDonor.classificationLabels,
              classificationConfidence:
                stub.classificationConfidence ??
                verdictDonor.classificationConfidence,
            }
          : {}),
      }));

      if (silent) {
        return processFileSwapInPlace(state, inputFileIds, provenancedOutputs);
      }

      return processFileSwap(state, inputFileIds, provenancedOutputs);
    }

    case "UNDO_CONSUME_FILES": {
      const { inputHVHFileStubs, outputFileIds } = action.payload;

      return processFileSwap(state, outputFileIds, inputHVHFileStubs);
    }

    case "RESET_CONTEXT": {
      
      return { ...initialFileContextState };
    }

    default:
      return state;
  }
}

function idsUnchanged(a: FileId[], b: FileId[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

function byIdUnchanged(
  a: Record<FileId, HVHFileStub>,
  b: Record<FileId, HVHFileStub>,
): boolean {
  const keysA = Object.keys(a);
  return (
    keysA.length === Object.keys(b).length &&
    keysA.every((id) => a[id as FileId] === b[id as FileId])
  );
}

function uiUnchanged(
  a: FileContextState["ui"],
  b: FileContextState["ui"],
): boolean {
  return (Object.keys(a) as Array<keyof FileContextState["ui"]>).every(
    (k) => a[k] === b[k],
  );
}

function setUnchanged<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const v of a) if (!b.has(v)) return false;
  return true;
}

export function withReducerIdentityGuard(
  reducer: (s: FileContextState, a: FileContextAction) => FileContextState,
): (s: FileContextState, a: FileContextAction) => FileContextState {
  if (process.env.NODE_ENV === "production") return reducer;
  return (state, action) => {
    const next = reducer(state, action);
    if (next === state) return next;
    if (
      next.files !== state.files &&
      idsUnchanged(next.files.ids, state.files.ids) &&
      byIdUnchanged(next.files.byId, state.files.byId)
    ) {
      console.error(
        `[FileReducer] '${action.type}' reallocated state.files without changing it — ` +
          "this re-renders every file consumer for nothing. Return the existing slice unchanged.",
      );
    }
    if (next.ui !== state.ui && uiUnchanged(next.ui, state.ui)) {
      console.error(
        `[FileReducer] '${action.type}' reallocated state.ui without changing it — ` +
          "this re-renders every UI consumer for nothing. Return the existing slice unchanged.",
      );
    }
    if (
      next.pinnedFiles !== state.pinnedFiles &&
      setUnchanged(next.pinnedFiles, state.pinnedFiles)
    ) {
      console.error(
        `[FileReducer] '${action.type}' reallocated state.pinnedFiles without changing it — ` +
          "this re-renders every pinned-files consumer for nothing.",
      );
    }
    return next;
  };
}
