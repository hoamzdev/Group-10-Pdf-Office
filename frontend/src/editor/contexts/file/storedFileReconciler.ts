import { FileId, HVHFileStub } from "@editor/types/fileContext";
import type {
  OpenDecision,
  ReconcilePort,
} from "@editor/contexts/file/storedFileReconciler.core";
import {
  syncLinkedFileFromDisk,
  persistDiskUpdate,
  deleteVanishedFile,
  detachedFields,
  diskBaseline,
  loadDiskVersion,
  refreshDiskBaselineAfterSave,
  notifyFileVanished,
  notifyDiskReloaded,
  notifyDiskTooLarge,
  notifyOpenFileDeleted,
  saveOrphanAsCopy,
} from "@editor/services/diskFileSync";
import {
  getDiskFileState,
  type PresentDiskFileState,
} from "@editor/services/desktopFileLink";
import { sourcePathForFile } from "@editor/services/fileImportPaths";
import { isPristineLocalPassthrough } from "@editor/services/pruneMissingRecentFiles";
import {
  cancelDiskConflict,
  requestDiskConflictChoice,
} from "@editor/services/diskConflictPrompt";
import { hasUnsavedWork } from "@editor/services/unsavedWork";

export type { OpenDecision, ReconcilePort };

async function useDiskVersion(
  stub: HVHFileStub,
  port: ReconcilePort,
): Promise<void> {
  const loaded = await loadDiskVersion(stub);
  if (!loaded) return;
  const { file, state } = loaded;
  const reloadedAt = Date.now();
  port.putFile(stub.id, file);
  await persistDiskUpdate(stub.id, file, state, reloadedAt);
  
  port.updateStub(stub.id, pickedUpFields(file, state, reloadedAt));

  port.reprocessFile(stub.id);
}

function pickedUpFields(
  file: File,
  state: PresentDiskFileState,
  reloadedAt: number,
): Partial<HVHFileStub> {
  return {
    size: file.size,
    lastModified: file.lastModified,
    
    processedFile: undefined,
    thumbnailUrl: undefined,
    isDirty: false,
    diskConflictAt: undefined,
    diskReloadedAt: reloadedAt,
    ...diskBaseline(state),
  };
}

const DISK_LINK_FIELDS = [
  "localFilePath",
  "isDirty",
  "diskSyncedSize",
  "diskSyncedModifiedMs",
  "orphanedFilePath",
  "diskConflictAt",
  "diskReloadedAt",
] as const satisfies readonly (keyof HVHFileStub)[];

export function persistedSourceFields(
  updates: Partial<HVHFileStub>,
): Partial<HVHFileStub> | null {
  const persisted: Partial<HVHFileStub> = {};
  let found = false;
  for (const field of DISK_LINK_FIELDS) {
    if (field in updates) {
      
      (persisted as Record<string, unknown>)[field] = updates[field];
      found = true;
    }
  }
  return found ? persisted : null;
}

export function inheritedSourceLink(
  sourceStub: HVHFileStub,
): Partial<HVHFileStub> {
  if (!sourceStub.localFilePath) return {};
  return {
    localFilePath: sourceStub.localFilePath,

    diskSyncedSize: sourceStub.diskSyncedSize,
    diskSyncedModifiedMs: sourceStub.diskSyncedModifiedMs,
  };
}

export async function sourceLinkForNewFile(
  file: File,
): Promise<Partial<HVHFileStub>> {
  const localFilePath = await sourcePathForFile(file);
  if (!localFilePath) return {};

  const state = await getDiskFileState(localFilePath);
  return {
    localFilePath,
    ...(state.availability === "present" ? diskBaseline(state) : {}),
  };
}

export async function reconcileBeforeOpen(
  stub: HVHFileStub,
  port: ReconcilePort,
): Promise<OpenDecision> {
  const fileId = stub.id;
  const outcome = await syncLinkedFileFromDisk(stub, hasUnsavedWork());

  if (outcome.status === "missing") {

    if (isPristineLocalPassthrough(stub)) {
      console.warn(
        `[Reconcile] ${stub.name} (${fileId}) no longer exists at ${stub.localFilePath}; removing it`,
      );
      notifyFileVanished(stub.name);
      void deleteVanishedFile(fileId);
      return { drop: true };
    }
    return {
      updates: detachedFields(stub.localFilePath),
      afterPublish: () => notifyOpenFileDeleted([stub.name]),
    };
  }

  if (outcome.status === "updated") {

    if (port.getStub(fileId)?.isDirty || hasUnsavedWork()) return {};
    const { file, state } = outcome;
    const reloadedAt = Date.now();
    void persistDiskUpdate(fileId, file, state, reloadedAt).catch((error) =>
      console.error(
        `[Reconcile] Failed to persist disk update for ${fileId}:`,
        error,
      ),
    );
    return {
      file,
      updates: pickedUpFields(file, state, reloadedAt),
      contentReplaced: true,

      afterPublish: () => notifyDiskReloaded(stub.name),
    };
  }

  const conflictAt = outcome.status === "conflict" ? Date.now() : undefined;
  const updates: Partial<HVHFileStub> = {
    ...(conflictAt ? { diskConflictAt: conflictAt } : {}),
    diskUnavailableReason:
      outcome.status === "unavailable" ? outcome.reason : undefined,
  };

  if (conflictAt) {
    return {
      updates,
      afterPublish: () =>
        requestDiskConflictChoice({
          fileId,
          name: stub.name,
          onUseDisk: () => void useDiskVersion(stub, port),
        }),
    };
  }

  if (outcome.status === "too-large") {

    return {
      updates,
      afterPublish: () =>
        notifyDiskTooLarge(stub.name, () => void useDiskVersion(stub, port)),
    };
  }

  return { updates };
}

async function resyncRecord(
  stub: HVHFileStub,
  port: ReconcilePort,
): Promise<HVHFileStub | null> {
  const fileId = stub.id;
  const outcome = await syncLinkedFileFromDisk(stub, hasUnsavedWork());

  if (outcome.status === "missing") {

    port.updateStub(fileId, detachedFields(stub.localFilePath));
    return stub;
  }

  if (outcome.status === "unavailable") {
    port.updateStub(fileId, { diskUnavailableReason: outcome.reason });
    return null;
  }

  if (stub.diskUnavailableReason) {
    port.updateStub(fileId, { diskUnavailableReason: undefined });
  }

  if (outcome.status === "superseded") return null;

  if (outcome.status === "too-large") {
    notifyDiskTooLarge(stub.name, () => void useDiskVersion(stub, port));
    return null;
  }

  if (outcome.status === "conflict") {

    if (stub.diskConflictAt) return null;
    port.updateStub(fileId, { diskConflictAt: Date.now() });
    requestDiskConflictChoice({
      fileId,
      name: stub.name,
      onUseDisk: () => void useDiskVersion(stub, port),
    });
    return null;
  }

  if (outcome.status === "updated") {

    const latest = port.getStub(fileId);
    if (
      !latest ||
      latest.isDirty ||
      hasUnsavedWork() ||
      latest.localFilePath !== stub.localFilePath
    ) {
      return null;
    }
    const { file, state } = outcome;
    const reloadedAt = Date.now();
    port.putFile(fileId, file);
    await persistDiskUpdate(fileId, file, state, reloadedAt);
    port.updateStub(fileId, pickedUpFields(file, state, reloadedAt));
    port.reprocessFile(fileId);
    notifyDiskReloaded(stub.name);
  }

  return null;
}

export async function reconcileOpenFiles(
  locations: string[],
  port: ReconcilePort,
): Promise<void> {
  const wanted = new Set(locations);
  const byPath = new Map<string, HVHFileStub[]>();
  for (const stub of port.listStubs()) {
    if (!stub.localFilePath || !wanted.has(stub.localFilePath)) continue;
    const held = byPath.get(stub.localFilePath);
    if (held) held.push(stub);
    else byPath.set(stub.localFilePath, [stub]);
  }

  const detached: HVHFileStub[] = [];
  for (const stubs of byPath.values()) {
    for (const stub of stubs) {
      const lost = await resyncRecord(stub, port);
      if (lost) detached.push(lost);
    }
  }

  if (detached.length === 0) return;
  const single = detached.length === 1 ? detached[0] : undefined;
  notifyOpenFileDeleted(
    detached.map((stub) => stub.name),
    single
      ? () => {
          void saveOrphanAsCopy(single).then((saved) => {
            if (saved) port.updateStub(single.id, saved.updates);
          });
        }
      : undefined,
  );
}

export function noteFileSaved(
  fileId: FileId,
  updates: Partial<HVHFileStub>,
  applyUpdates: (updates: Partial<HVHFileStub>) => void,
): void {

  if (updates.isDirty !== false || !updates.localFilePath) return;
  void refreshDiskBaselineAfterSave(fileId, updates.localFilePath)
    .then((baseline) => {
      if (baseline) applyUpdates(baseline);
    })
    .catch((error) =>
      console.error(`[Reconcile] Failed to re-baseline ${fileId}:`, error),
    );
}

export function forgetFile(fileId: FileId): void {

  cancelDiskConflict(fileId);
}
