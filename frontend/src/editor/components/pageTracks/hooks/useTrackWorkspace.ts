import { useCallback, useEffect, useMemo, useReducer } from "react";
import { useFileState } from "@editor/contexts/FileContext";
import { FileId } from "@editor/types/file";
import { PageSize, TrackSource } from "@editor/components/pageTracks/types";
import { ProcessedFilePage } from "@editor/types/fileContext";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import { isPdfFile } from "@editor/utils/fileUtils";
import { isPageImage } from "@editor/components/pageTracks/trackFileKind";
import {
  changedTrackIds,
  initialTrackEditorState,
  TrackEditorAction,
  TrackEditorState,
  trackEditorReducer,
} from "@editor/components/pageTracks/trackWorkspaceReducer";

export interface TrackWorkspaceHook {
  state: TrackEditorState;
  dispatch: (action: TrackEditorAction) => void;
  
  pendingFileIds: FileId[];
  
  unsupportedFileIds: FileId[];
  
  hasEditableFiles: boolean;
  changedFileIds: FileId[];
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

function unrotatedSize(page: ProcessedFilePage): PageSize {
  const width = page.width ?? 0;
  const height = page.height ?? 0;
  const quarterTurn = (page.rotation ?? 0) % 180 !== 0;
  return quarterTurn ? { width: height, height: width } : { width, height };
}

export function useTrackWorkspace(): TrackWorkspaceHook {
  const { state: fileState } = useFileState();
  const [state, dispatch] = useReducer(
    trackEditorReducer,
    initialTrackEditorState,
  );

  const { sources, pendingFileIds, unsupportedFileIds, hasEditableFiles } =
    useMemo(() => {
      const resolved: TrackSource[] = [];
      const pending: FileId[] = [];
      const unsupported: FileId[] = [];
      let anyEditable = false;

      for (const fileId of fileState.files.ids) {
        const stub = fileState.files.byId[fileId];
        if (!stub) {
          unsupported.push(fileId);
          continue;
        }
        const contentKey = `${stub.size}:${stub.lastModified}`;

        if (isPageImage(stub)) {
          anyEditable = true;
          resolved.push({
            fileId,
            name: stub.name,
            pageCount: 1,
            rotations: [0],
            sizes: [{ width: 0, height: 0 }],
            contentKey,
          });
          continue;
        }

        if (!isPdfFile(stub)) {
          unsupported.push(fileId);
          continue;
        }
        anyEditable = true;

        if (stub.processedFile?.isEncrypted && !getPdfAccess(fileId)) {
          pending.push(fileId);
          continue;
        }

        const pages = stub.processedFile?.pages;
        if (!pages || pages.length === 0) {
          pending.push(fileId);
          continue;
        }

        resolved.push({
          fileId,
          name: stub.name,
          pageCount: pages.length,
          rotations: pages.map((page) => page.rotation ?? 0),
          sizes: pages.map(unrotatedSize),
          contentKey,
        });
      }

      return {
        sources: resolved,
        pendingFileIds: pending,
        unsupportedFileIds: unsupported,
        hasEditableFiles: anyEditable,
      };
    }, [fileState.files]);

  useEffect(() => {
    dispatch({ type: "sync", sources });
  }, [sources]);

  const changedFileIds = useMemo(() => changedTrackIds(state), [state]);

  const stableDispatch = useCallback(
    (action: TrackEditorAction) => dispatch(action),
    [],
  );

  return {
    state,
    dispatch: stableDispatch,
    pendingFileIds,
    unsupportedFileIds,
    hasEditableFiles,
    changedFileIds,
    isDirty: changedFileIds.length > 0,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
