import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { alert } from "@editor/components/toast";
import { useFileActions, useFileState } from "@editor/contexts/FileContext";
import {
  createChildStub,
  generateProcessedFileMetadata,
} from "@editor/contexts/file/fileActions";
import { createHVHFile, HVHFile, HVHFileStub } from "@editor/types/fileContext";
import { FileId } from "@editor/types/file";
import {
  PolicyBlockedError,
  assertFilesNotBlocked,
} from "@editor/services/policyFileGuard";
import { TrackWorkspace } from "@editor/components/pageTracks/types";
import {
  buildTrackFile,
  policyIdsForTracks,
} from "@editor/components/pageTracks/buildTrackFile";
import { SignedPdfEditsBlockedError } from "@editor/services/pdfSessionUnlock";

const SAVE_TOOL_ID = "reorganizePages" as const;

export interface TrackSaveProgress {
  done: number;
  total: number;
}

export interface TrackSaveOptions {
  
  onVersioned?: (previousId: FileId, nextId: FileId) => void;
  
  onMaterialized?: (result: {
    dropTrackIds: FileId[];
    order: FileId[];
    
    placements: { fileId: FileId; afterFileId: FileId | null }[];
  }) => void;
}

export interface TrackSaveHook {
  saving: boolean;
  progress: TrackSaveProgress | null;
  
  save: (trackIds?: FileId[]) => Promise<Map<FileId, SavedVersion> | null>;
}

export interface SavedVersion {
  file: HVHFile;
  stub?: HVHFileStub;
}

interface BuiltTrack {
  
  trackId: FileId;
  
  inputFileId: FileId | null;
  parentStub: HVHFileStub;
  file: File;
}

export function useTrackSave(
  workspace: TrackWorkspace,
  changedFileIds: FileId[],
  options: TrackSaveOptions = {},
): TrackSaveHook {
  const { selectors } = useFileState();
  const { actions } = useFileActions();
  const { t } = useTranslation();
  const onVersionedRef = useRef(options.onVersioned);
  onVersionedRef.current = options.onVersioned;
  const onMaterializedRef = useRef(options.onMaterialized);
  onMaterializedRef.current = options.onMaterialized;
  const [saving, setSaving] = useState(false);
  const inspectionCancellation = useRef<AbortController | null>(null);
  useEffect(() => () => inspectionCancellation.current?.abort(), []);
  const [progress, setProgress] = useState<TrackSaveProgress | null>(null);

  const save = useCallback(
    async (trackIds?: FileId[]) => {
      const toSave = trackIds
        ? changedFileIds.filter((id) => trackIds.includes(id))
        : changedFileIds;
      if (saving || toSave.length === 0) return null;

      const emptied = toSave.filter((id) => {
        const track = workspace.tracks[id];
        return track != null && !track.isNew && track.pages.length === 0;
      });
      const rebuilt = toSave.filter(
        (id) => (workspace.tracks[id]?.pages.length ?? 0) > 0,
      );

      setSaving(true);
      setProgress({ done: 0, total: rebuilt.length });
      const policyIds = policyIdsForTracks(
        workspace,
        rebuilt,
        selectors.getHVHFileStub,
      );

      const cancellation = new AbortController();
      inspectionCancellation.current = cancellation;
      try {
        assertFilesNotBlocked(policyIds);

        const built: BuiltTrack[] = [];
        for (const id of rebuilt) {
          const track = workspace.tracks[id];
          if (!track) continue;
          const output = await buildTrackFile(track, {
            getStub: selectors.getHVHFileStub,
            getFile: selectors.getFile,
            signal: cancellation.signal,
          });
          if (!output) continue;
          built.push({
            trackId: id,
            inputFileId: track.isNew ? null : id,
            ...output,
          });
          setProgress({ done: built.length, total: rebuilt.length });
        }

        assertFilesNotBlocked(policyIds);

        const versioned = new Map<FileId, SavedVersion>();
        for (const entry of built) {
          if (entry.inputFileId == null) continue;
          const processedFile = await generateProcessedFileMetadata(entry.file);
          const outputStub = createChildStub(
            entry.parentStub,
            { toolId: SAVE_TOOL_ID, timestamp: Date.now() },
            entry.file,
            processedFile?.thumbnailUrl,
            processedFile,
          );
          const file = createHVHFile(entry.file, outputStub.id);
          await actions.consumeFiles(
            [entry.inputFileId],
            [file],
            [outputStub],
            { silent: true },
          );
          versioned.set(entry.inputFileId, { stub: outputStub, file });
          onVersionedRef.current?.(entry.inputFileId, outputStub.id);
        }

        const splitEntries = built.filter((entry) => entry.inputFileId == null);
        const materializedIds = new Map<FileId, FileId>();
        const saved = new Map<FileId, SavedVersion>(versioned);
        if (splitEntries.length > 0) {
          const added = await actions.addFiles(
            splitEntries.map((entry) => entry.file),
            { selectFiles: false, skipUploadTracking: true },
          );

          splitEntries.forEach((entry, index) => {
            const file = added[index];
            if (!file) return;
            materializedIds.set(entry.trackId, file.fileId);
            saved.set(entry.trackId, { file });
          });
        }

        if (emptied.length > 0) {

          await actions.removeFiles(emptied, false);
        }

        if (materializedIds.size > 0) {
          const emptiedSet = new Set(emptied);
          const order = workspace.order.flatMap((id) => {
            if (emptiedSet.has(id)) return [];
            return [
              versioned.get(id)?.file.fileId ?? materializedIds.get(id) ?? id,
            ];
          });

          const placements = [...materializedIds.entries()].map(
            ([trackId, fileId]) => {
              const source = workspace.tracks[trackId]?.splitFromFileId;
              return {
                fileId,
                afterFileId: source
                  ? (versioned.get(source)?.file.fileId ?? source)
                  : null,
              };
            },
          );
          onMaterializedRef.current?.({
            dropTrackIds: [...materializedIds.keys()],
            order,
            placements,
          });
        }

        return saved;
      } catch (error) {
        if (cancellation.signal.aborted) return null;
        if (error instanceof PolicyBlockedError) {
          alert({
            alertType: "warning",
            title: t("policy.recoveryTitle"),
            body: t("policy.recoveryBody"),
          });
        } else if (error instanceof SignedPdfEditsBlockedError) {
          alert({
            alertType: "warning",
            title: t(
              "signedPdf.editsBlockedTitle",
              "Signed PDF can't be changed",
            ),
            body: error.message,
            expandable: false,
          });
        } else {
          console.error("[PageTracks] save failed", error);
          alert({
            alertType: "error",
            title: t("pageTracks.saveFailed.title", "Couldn't save changes"),
            body: t(
              "pageTracks.saveFailed.body",
              "Your edits haven't been lost. Try saving again.",
            ),
          });
        }
        return null;
      } finally {
        if (inspectionCancellation.current === cancellation)
          inspectionCancellation.current = null;
        setSaving(false);
        setProgress(null);
      }
    },
    [actions, changedFileIds, saving, selectors, t, workspace],
  );

  return { saving, progress, save };
}
