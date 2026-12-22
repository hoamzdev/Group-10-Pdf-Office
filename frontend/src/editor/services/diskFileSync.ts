import { FileId, HVHFileStub } from "@editor/types/fileContext";
import {
  DiskFileState,
  DiskUnavailableReason,
  PresentDiskFileState,
  desktopFileLinkingSupported,
  getDiskFileState,
  readFileFromDisk,
} from "@editor/services/desktopFileLink";
import { fileStorage } from "@editor/services/fileStorage";

export type DiskSyncOutcome =
  
  | { status: "not-linked" }
  /** A superseded version. It inherited the path but no longer represents it,
   *  and its stored bytes are the only copy of that version. */
  | { status: "superseded" }
  | { status: "missing" }
  | { status: "unavailable"; reason: DiskUnavailableReason }
  /** Disk matches what we last read; the stored copy is current. */
  | { status: "unchanged" }
  /** Disk moved on, but we hold unsaved in-app edits, so we keep ours. */
  | { status: "conflict" }
  | { status: "too-large"; size: number }
  /** Disk moved on and we had nothing unsaved, so these are the live bytes. */
  | { status: "updated"; file: File; state: PresentDiskFileState };

export function hasDiskChanged(
  stub: Pick<HVHFileStub, "diskSyncedSize" | "diskSyncedModifiedMs">,
  state: PresentDiskFileState,
): boolean {
  if (stub.diskSyncedSize == null || stub.diskSyncedModifiedMs == null) {
    return true;
  }
  if (state.size !== stub.diskSyncedSize) return true;
  if (state.modifiedMs === 0) return false;
  return state.modifiedMs !== stub.diskSyncedModifiedMs;
}

export function diskAvailabilityFields(
  state: DiskFileState,
): Pick<HVHFileStub, "diskUnavailableReason"> {
  return {
    diskUnavailableReason:
      state.availability === "unavailable" ? state.reason : undefined,
  };
}

export function diskBaseline(
  state: PresentDiskFileState,
): Pick<HVHFileStub, "diskSyncedSize" | "diskSyncedModifiedMs"> {
  return {
    diskSyncedSize: state.size,
    diskSyncedModifiedMs: state.modifiedMs,
  };
}

export function detachedFields(
  path: string | undefined,
): Pick<
  HVHFileStub,
  | "localFilePath"
  | "diskSyncedSize"
  | "diskSyncedModifiedMs"
  | "diskConflictAt"
  | "diskUnavailableReason"
  | "orphanedFilePath"
> {
  return {
    localFilePath: undefined,
    diskSyncedSize: undefined,
    diskSyncedModifiedMs: undefined,
    diskConflictAt: undefined,
    diskUnavailableReason: undefined,
    orphanedFilePath: path,
  };
}

const AUTO_RELOAD_MAX_BYTES = 512 * 1024 * 1024;

const SELF_WRITE_MAX_MS = 10_000;
const selfWrites = new Map<string, number>();

export function beginSelfWrite(path: string): void {
  selfWrites.set(path, Date.now() + SELF_WRITE_MAX_MS);
}

export function endSelfWrite(path: string): void {
  selfWrites.delete(path);
}

function isSelfWrite(path: string): boolean {
  const until = selfWrites.get(path);
  if (until == null) return false;
  
  if (Date.now() > until) {
    selfWrites.delete(path);
    return false;
  }
  return true;
}

export function __resetSelfWrites(): void {
  selfWrites.clear();
}

export async function syncLinkedFileFromDisk(
  stub: HVHFileStub,
  hasUnsavedWork = false,
): Promise<DiskSyncOutcome> {
  if (!desktopFileLinkingSupported || !stub.localFilePath) {
    return { status: "not-linked" };
  }

  if (isSelfWrite(stub.localFilePath)) return { status: "unchanged" };

  const state = await getDiskFileState(stub.localFilePath);
  if (state.availability === "gone") return { status: "missing" };
  if (state.availability === "unavailable") {
    return { status: "unavailable", reason: state.reason };
  }
  
  if (stub.isLeaf !== false && stub.diskConflictAt)
    return { status: "conflict" };
  if (!hasDiskChanged(stub, state)) return { status: "unchanged" };

  if (stub.isLeaf === false) return { status: "superseded" };
  if (stub.isDirty || hasUnsavedWork) return { status: "conflict" };
  if (state.size > AUTO_RELOAD_MAX_BYTES) {
    return { status: "too-large", size: state.size };
  }

  const bytes = await readFileFromDisk(stub.localFilePath);
  if (!bytes) return { status: "unchanged" };

  const after = await getDiskFileState(stub.localFilePath);
  if (
    after.availability !== "present" ||
    after.size !== state.size ||
    after.modifiedMs !== state.modifiedMs ||
    bytes.byteLength !== state.size
  ) {
    
    return { status: "unchanged" };
  }

  const file = new File([bytes], stub.name, {
    type: stub.type || "application/pdf",
    lastModified: state.modifiedMs || Date.now(),
  });
  return { status: "updated", file, state };
}

export async function loadDiskVersion(
  stub: HVHFileStub,
): Promise<{ file: File; state: PresentDiskFileState } | null> {
  if (!desktopFileLinkingSupported || !stub.localFilePath) return null;
  const state = await getDiskFileState(stub.localFilePath);
  if (state.availability !== "present") return null;
  const bytes = await readFileFromDisk(stub.localFilePath);
  if (!bytes) return null;
  const file = new File([bytes], stub.name, {
    type: stub.type || "application/pdf",
    lastModified: state.modifiedMs || Date.now(),
  });
  return { file, state };
}

export async function persistDiskUpdate(
  fileId: FileId,
  file: File,
  state: PresentDiskFileState,
  reloadedAt: number,
): Promise<void> {
  await fileStorage.updateFileMetadata(fileId, {
    data: file,
    size: file.size,
    lastModified: file.lastModified,
    quickKey: `${file.name}|${file.size}|${file.lastModified}`,
    thumbnail: undefined,
    thumbnailStoredAt: undefined,

    isDirty: false,
    diskConflictAt: undefined,
    diskReloadedAt: reloadedAt,
    ...diskBaseline(state),
  });
}

export async function refreshDiskBaselineAfterSave(
  fileId: FileId,
  path: string,
): Promise<Pick<
  HVHFileStub,
  "diskSyncedSize" | "diskSyncedModifiedMs" | "diskConflictAt"
> | null> {
  try {
    if (!desktopFileLinkingSupported) return null;
    const state = await getDiskFileState(path);
    if (state.availability !== "present") return null;

    const baseline = { ...diskBaseline(state), diskConflictAt: undefined };
    await fileStorage.updateFileMetadata(fileId, baseline);
    return baseline;
  } finally {
    
    endSelfWrite(path);
  }
}

export async function deleteVanishedFile(fileId: FileId): Promise<void> {
  try {
    await fileStorage.deleteHVHFile(fileId);
  } catch (error) {
    console.error("[diskFileSync] Failed to delete vanished file:", error);
  }
}

export async function saveOrphanAsCopy(
  stub: HVHFileStub,
): Promise<{ path: string; updates: Partial<HVHFileStub> } | null> {
  try {

    const { downloadFileWithPolicy } =
      await import("@editor/services/exportWithPolicy");
    const file = await fileStorage.getHVHFile(stub.id);
    if (!file) return null;

    const result = await downloadFileWithPolicy({
      data: file,
      filename: stub.name,
      fileId: stub.id,
    });
    if (result.cancelled || !result.savedPath) return null;

    const state = await getDiskFileState(result.savedPath);
    const updates: Partial<HVHFileStub> = {
      localFilePath: result.savedPath,
      orphanedFilePath: undefined,
      diskConflictAt: undefined,
      diskUnavailableReason: undefined,
      isDirty: false,
      ...(state.availability === "present" ? diskBaseline(state) : {}),
    };
    await fileStorage.updateFileMetadata(stub.id, updates);
    return { path: result.savedPath, updates };
  } catch (error) {
    console.error("[diskFileSync] Save as copy failed:", error);
    return null;
  }
}

interface Translator {
  t: (key: string, options?: Record<string, unknown>) => string;
}

function isTranslator(value: unknown): value is Translator {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Translator).t === "function"
  );
}

function translate(
  key: string,
  defaultValue: string,
  params?: Record<string, string | number>,
): string {
  try {
    const i18next = (globalThis as Record<string, unknown>).i18next;
    if (isTranslator(i18next)) {
      return i18next.t(key, { defaultValue, ...params });
    }
  } catch {
    /* translation is best-effort; the English default still reads fine */
  }
  return defaultValue;
}

interface ToastSpec {
  title: string;
  body: string;
  durationMs?: number;
  isPersistentPopup?: boolean;
  alertType?: "warning" | "neutral";
  buttonText?: string;
  buttonCallback?: () => void;
}

function toast({ alertType = "warning", ...options }: ToastSpec): void {
  void import("@editor/components/toast")
    .then(({ alert }) =>
      alert({ alertType, expandable: false, privateBody: true, ...options }),
    )
    .catch((error) => console.error("[diskFileSync] toast failed:", error));
}

export function notifyFileVanished(name: string): void {
  toast({
    title: translate("desktopFileLink.missing.title", "File no longer exists"),
    body: translate(
      "desktopFileLink.missing.body",
      `"${name}" has been deleted or moved on disk, so it has been removed from your files.`,
      { name },
    ),
    durationMs: 8000,
  });
}

export function notifyOpenFileDeleted(
  names: string[],
  onSaveAs?: () => void,
): void {
  const single = names.length === 1;
  toast({
    title: translate(
      "desktopFileLink.openDeleted.title",
      single ? "File deleted on disk" : "Files deleted on disk",
      { count: names.length },
    ),
    body: translate(
      "desktopFileLink.openDeleted.body",
      single
        ? `"${names[0]}" no longer exists on disk. It is still open here - saving will ask you for a new location.`
        : `${names.length} files no longer exist on disk. They are still open here - saving each one will ask you for a new location.`,
      { count: names.length, name: names[0] },
    ),
    isPersistentPopup: true,
    ...(onSaveAs && single
      ? {
          buttonText: translate("desktopFileLink.saveAs", "Save as…"),
          buttonCallback: onSaveAs,
        }
      : {}),
  });
}

export function notifyDiskTooLarge(name: string, onReload?: () => void): void {
  toast({
    title: translate("desktopFileLink.tooLarge.title", "File changed on disk"),
    body: translate(
      "desktopFileLink.tooLarge.body",
      `"${name}" changed on disk. It is large enough that reloading it will take a while, so the version here has been left alone.`,
      { name },
    ),
    isPersistentPopup: true,
    ...(onReload
      ? {
          buttonText: translate(
            "desktopFileLink.useDiskVersion",
            "Use disk version",
          ),
          buttonCallback: onReload,
        }
      : {}),
  });
}

export function notifyDiskReloaded(name: string): void {
  toast({
    alertType: "neutral",
    title: translate("desktopFileLink.reloaded.title", "Updated from disk"),
    body: translate(
      "desktopFileLink.reloaded.body",
      `"${name}" changed on disk and has been reloaded.`,
      { name },
    ),
    durationMs: 6000,
  });
}
