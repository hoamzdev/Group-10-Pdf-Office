

import { FileId, BaseFileMetadata } from "@editor/types/file";
import { FolderId } from "@editor/types/folder";
import {
  HVHFile,
  HVHFileStub,
  createHVHFile,
  type ClassificationConfidence,
} from "@editor/types/fileContext";
import {
  indexedDBManager,
  DATABASE_CONFIGS,
} from "@editor/services/indexedDBManager";
import { alert } from "@editor/components/toast";
import i18n from "i18next";
import { getPdfAccess } from "@editor/services/pdfAccessService";

const THUMBNAIL_TTL_MS = 30 * 24 * 60 * 60 * 1000; 

export interface StoredHVHFileRecord extends BaseFileMetadata {

  data: ArrayBuffer | Blob;
  fileId: FileId; 
  quickKey: string; 
  thumbnail?: string;
  thumbnailStoredAt?: number; 
  
  isEncrypted?: boolean;
  requiresOpeningPassword?: boolean;
  url?: string;

  localFilePath?: string;

  diskSyncedSize?: number;
  diskSyncedModifiedMs?: number;

  orphanedFilePath?: string;
  
  diskConflictAt?: number;
  
  diskReloadedAt?: number;

  isDirty?: boolean;

  classificationLabels?: string[];
  
  classificationConfidence?: ClassificationConfidence;

  classificationLocked?: boolean;
}

export interface StorageStats {
  used: number;
  available: number;
  fileCount: number;
  quota?: number;
}

export function legacyDerivedFromTool(
  record: StoredHVHFileRecord,
): boolean | undefined {
  if ((record.toolHistory?.length ?? 0) > 0) return true;
  if ((record.versionNumber ?? 1) > 1) return true;
  if (record.parentFileId != null) return true;
  return undefined;
}

function isBlobValueRejection(error: unknown): boolean {
  const name = (error as DOMException | null)?.name;
  return name === "UnknownError" || name === "DataCloneError";
}

class StalledWriteError extends Error {
  override name = "StalledWriteError";
}

const WRITE_STALL_BASE_MS = 5000;
const WRITE_STALL_BYTES_PER_MS = 10_000;

function writeStallDeadlineMs(size: number): number {
  return WRITE_STALL_BASE_MS + Math.ceil(size / WRITE_STALL_BYTES_PER_MS);
}

const BLOB_VALUES_UNSUPPORTED_KEY = "hvh.indexeddb.blobValuesUnsupported";

function readBlobValuesSupported(): boolean {
  try {
    return localStorage.getItem(BLOB_VALUES_UNSUPPORTED_KEY) !== "true";
  } catch {
    
    return true;
  }
}

function persistBlobValuesUnsupported(): void {
  try {
    localStorage.setItem(BLOB_VALUES_UNSUPPORTED_KEY, "true");
  } catch {
    // Storage unavailable: the session-scoped flag still degrades this session.
  }
}

export function maintenanceMayRewrite(
  record: { data: ArrayBuffer | Blob },
  blobValuesSupported: boolean,
): boolean {
  return !(record.data instanceof Blob) || blobValuesSupported;
}

export function shouldBumpThumbnailTtl(
  record: Pick<StoredHVHFileRecord, "thumbnail" | "thumbnailStoredAt">,
  now: number = Date.now(),
): boolean {
  if (!record.thumbnail || !record.thumbnailStoredAt) return false;
  const age = now - record.thumbnailStoredAt;
  return age >= THUMBNAIL_TTL_MS / 2 && age < THUMBNAIL_TTL_MS;
}

async function blobReadFailure(data: Blob): Promise<unknown> {
  try {
    await data.slice(0, 1).arrayBuffer();
    return null;
  } catch (error) {
    return error ?? new Error("Reading a stored blob's bytes failed");
  }
}

const unreadableListeners = new Set<(fileId: FileId) => void>();

export function onRecordUnreadable(
  listener: (fileId: FileId) => void,
): () => void {
  unreadableListeners.add(listener);
  return () => unreadableListeners.delete(listener);
}

const PROBE_UNANSWERED = { unanswered: true } as const;
const PROBE_DEADLINE_MS = 3000;

export async function copyBlobBytes(source: Blob): Promise<ArrayBuffer> {
  const failure = await withProbeDeadline(blobReadFailure(source));
  if (failure === PROBE_UNANSWERED) {
    throw new Error("Blob backing store did not answer a read probe");
  }
  if (failure) throw failure;
  return source.arrayBuffer();
}

function withProbeDeadline(
  probe: Promise<unknown>,
): Promise<unknown | typeof PROBE_UNANSWERED> {
  return Promise.race([
    probe,
    new Promise<typeof PROBE_UNANSWERED>((resolve) =>
      setTimeout(() => resolve(PROBE_UNANSWERED), PROBE_DEADLINE_MS),
    ),
  ]);
}

function fileFromRecord(record: StoredHVHFileRecord): File {
  const { data } = record;
  if (
    data instanceof File &&
    data.name === record.name &&
    data.type === record.type &&
    data.lastModified === record.lastModified
  ) {
    return data;
  }
  return new File([data], record.name, {
    type: record.type,
    lastModified: record.lastModified,
  });
}

function settleOnAbort(
  transaction: IDBTransaction,
  settle: (reason: Error) => void,
): void {
  transaction.onabort = () =>
    settle(
      transaction.error ??
        new Error("IndexedDB transaction aborted before it completed"),
    );
}

class FileStorageService {
  private readonly dbConfig = DATABASE_CONFIGS.FILES;
  private readonly storeName = "files";
  
  private blobValuesSupported = readBlobValuesSupported();
  
  private blobReadbackVerified = false;
  
  private blobWriteVerified = false;
  
  private readonly unwritableRecords = new Set<FileId>();
  
  private readonly unreadableRecords = new Set<FileId>();
  
  private readonly auditedRecords = new Set<FileId>();

  private async getDatabase(): Promise<IDBDatabase> {
    return indexedDBManager.openDatabase(this.dbConfig);
  }

  private isThumbnailFresh(record: StoredHVHFileRecord): boolean {
    
    if (
      record.isEncrypted === undefined &&
      (record.type === "application/pdf" || /\.pdf$/i.test(record.name))
    )
      return false;
    if (!record.thumbnail) return false;
    if (!record.thumbnailStoredAt) return false;
    return Date.now() - record.thumbnailStoredAt < THUMBNAIL_TTL_MS;
  }

  private async bumpThumbnailTTL(ids: FileId[], clear = false): Promise<void> {
    const targets = ids.filter((id) => !this.unwritableRecords.has(id));
    if (targets.length === 0) return;
    const db = await this.getDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);

      targets.forEach((id) => {
        const req = store.get(id);
        req.onsuccess = () => {
          const record = req.result as StoredHVHFileRecord | undefined;
          if (!record) return;
          if (clear) {
            record.thumbnail = undefined;
            record.thumbnailStoredAt = undefined;
          } else {
            record.thumbnailStoredAt = Date.now();
          }

          try {
            const put = store.put(record);
            put.onerror = (event) => {

              this.unwritableRecords.add(id);
              this.noteBlobRefusal(put.error);
              console.warn(
                `[fileStorage] thumbnail TTL bump skipped for ${id}:`,
                put.error,
              );
              
              event.preventDefault();
              event.stopPropagation();
            };
          } catch (error) {
            this.unwritableRecords.add(id);
            console.warn(
              `[fileStorage] thumbnail TTL bump could not be issued for ${id}:`,
              error,
            );
          }
        };
        req.onerror = () => reject(req.error);
      });
    });
  }

  async storeHVHFile(
    hvhFile: HVHFile,
    stub: HVHFileStub,
  ): Promise<void> {
    const db = await this.getDatabase();

    const record: StoredHVHFileRecord = {
      id: hvhFile.fileId,
      fileId: hvhFile.fileId, // Explicit field for clarity
      quickKey: hvhFile.quickKey,
      name: hvhFile.name,
      type: hvhFile.type,
      size: hvhFile.size,
      lastModified: hvhFile.lastModified,
      createdAt: stub.createdAt,

      data: this.blobValuesSupported
        ? hvhFile
        : await copyBlobBytes(hvhFile),
      thumbnail: stub.thumbnailUrl,
      thumbnailStoredAt: stub.thumbnailUrl ? Date.now() : undefined,
      isEncrypted:
        getPdfAccess(hvhFile)?.encrypted ??
        stub.processedFile?.isEncrypted,
      requiresOpeningPassword:
        getPdfAccess(hvhFile)?.requiresOpeningPassword ??
        stub.processedFile?.requiresOpeningPassword,
      localFilePath: stub.localFilePath,
      diskSyncedSize: stub.diskSyncedSize,
      diskSyncedModifiedMs: stub.diskSyncedModifiedMs,
      orphanedFilePath: stub.orphanedFilePath,
      diskConflictAt: stub.diskConflictAt,
      diskReloadedAt: stub.diskReloadedAt,
      isDirty: stub.isDirty,
      isLeaf: stub.isLeaf ?? true,
      remoteStorageId: stub.remoteStorageId,
      remoteStorageUpdatedAt: stub.remoteStorageUpdatedAt,
      remoteOwnerUsername: stub.remoteOwnerUsername,
      remoteOwnedByCurrentUser: stub.remoteOwnedByCurrentUser,
      remoteAccessRole: stub.remoteAccessRole,
      remoteSharedViaLink: stub.remoteSharedViaLink,
      remoteHasShareLinks: stub.remoteHasShareLinks,
      remoteShareToken: stub.remoteShareToken,

      versionNumber: stub.versionNumber ?? 1,
      originalFileId: stub.originalFileId ?? hvhFile.fileId,
      parentFileId: stub.parentFileId ?? undefined,
      toolHistory: stub.toolHistory ?? [],
      derivedFromTool: stub.derivedFromTool ?? false,
      sourceFileIds: stub.sourceFileIds,

      folderId: stub.folderId ?? null,

      classificationLabels: stub.classificationLabels,
      classificationConfidence: stub.classificationConfidence,
      classificationLocked: stub.classificationLocked,
    };

    const deadline = writeStallDeadlineMs(hvhFile.size);
    try {
      const unproven = record.data instanceof Blob && !this.blobWriteVerified;
      await this.addFileRecord(db, record, unproven ? deadline : undefined);
    } catch (error) {

      const stalled = error instanceof StalledWriteError;
      if (
        !(record.data instanceof Blob) ||
        (!stalled && !this.noteBlobRefusal(error))
      ) {
        throw error;
      }
      record.data = await copyBlobBytes(record.data);
      
      await this.addFileRecord(db, record, deadline);
      return;
    }
    if (record.data instanceof Blob) this.blobWriteVerified = true;

    if (record.data instanceof Blob && !this.blobReadbackVerified) {
      await this.verifyStoredBlobReadable(db, record, hvhFile);
    }
  }

  private async verifyStoredBlobReadable(
    db: IDBDatabase,
    record: StoredHVHFileRecord,
    source: File,
  ): Promise<void> {
    
    const stored = await this.readRecord(db, record.id).catch(() => undefined);
    if (!(stored?.data instanceof Blob)) return;

    const failure = await withProbeDeadline(blobReadFailure(stored.data));
    if (!failure) {
      this.blobReadbackVerified = true;
      return;
    }
    if (failure === PROBE_UNANSWERED) {

      console.warn(
        `[fileStorage] readability probe for ${record.id} did not answer in ${PROBE_DEADLINE_MS}ms`,
      );
      return;
    }

    this.noteBlobUnreadable(failure);
    try {
      record.data = await source.arrayBuffer();
      await this.putRecord(db, record);
    } catch (error) {

      console.warn(
        `[fileStorage] could not rewrite ${record.id} as an in-memory copy:`,
        error,
      );
    }
  }

  private noteBlobRefusal(error: unknown): boolean {
    if (!isBlobValueRejection(error)) return false;
    this.disableBlobValues(
      "IndexedDB rejected a Blob value; falling back to in-memory copies on this browser. " +
        "Very large files may now exhaust renderer memory.",
      error,
    );
    return true;
  }

  private noteBlobUnreadable(error: unknown): void {
    this.disableBlobValues(
      "IndexedDB accepted a Blob value but could not read its bytes back; " +
        "falling back to in-memory copies on this browser. " +
        "Very large files may now exhaust renderer memory.",
      error,
    );
  }

  private disableBlobValues(message: string, error: unknown): void {
    if (!this.blobValuesSupported) return;
    this.blobValuesSupported = false;
    persistBlobValuesUnsupported();
    console.warn(message, error);
  }

  private reportIfUnreadable(record: StoredHVHFileRecord): void {
    if (!(record.data instanceof Blob)) return;
    if (this.auditedRecords.has(record.id)) return;
    this.auditedRecords.add(record.id);
    void blobReadFailure(record.data).then((failure) => {
      if (!failure) {
        this.blobReadbackVerified = true;
        if (!this.blobValuesSupported) void this.rescueBlobRecord(record.id);
        return;
      }
      this.noteBlobUnreadable(failure);
      this.reportUnreadableRecord(record, failure);
    });
  }

  private async rescueBlobRecord(fileId: FileId): Promise<void> {
    try {
      const db = await this.getDatabase();
      const record = await this.readRecord(db, fileId);
      if (!(record?.data instanceof Blob)) return;
      const bytes = await withProbeDeadline(record.data.arrayBuffer());
      if (bytes === PROBE_UNANSWERED || !(bytes instanceof ArrayBuffer)) return;
      record.data = bytes;
      await this.putRecord(db, record);
      console.info(
        `[fileStorage] rescued "${record.name}" (${fileId}) to an in-memory copy before this browser could lose its blob`,
      );
    } catch (error) {
      
      console.warn(`[fileStorage] could not rescue ${fileId}:`, error);
    }
  }

  private reportUnreadableRecord(
    record: StoredHVHFileRecord,
    failure: unknown,
  ): void {
    if (this.unreadableRecords.has(record.id)) return;
    this.unreadableRecords.add(record.id);

    for (const listener of unreadableListeners) listener(record.id);
    console.error(
      `[fileStorage] stored data for "${record.name}" (${record.id}) cannot be read; ` +
        "the browser no longer has the blob's backing store",
      failure,
    );
    alert({
      alertType: "warning",
      title: i18n.t("fileStorage.unreadable.title", "File data is unavailable"),
      body: i18n.t(
        "fileStorage.unreadable.body",
        '"{{name}}" is saved in this browser but its contents can no longer be read. Upload the file again to keep working on it.',
        { name: record.name },
      ),
      privateBody: true,
      expandable: false,
      durationMs: 8000,
    });
  }

  private async updateRecord(
    fileId: FileId,
    mutate: (record: StoredHVHFileRecord) => boolean | void,
  ): Promise<boolean> {
    const db = await this.getDatabase();
    try {
      return await this.readModifyWrite(db, fileId, mutate);
    } catch (error) {
      
      if (!this.noteBlobRefusal(error)) throw error;
      return await this.rewriteRecordAsCopy(db, fileId, mutate);
    }
  }

  private readModifyWrite(
    db: IDBDatabase,
    fileId: FileId,
    mutate: (record: StoredHVHFileRecord) => boolean | void,
  ): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      let written = false;
      settleOnAbort(transaction, reject);
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => resolve(written);

      const store = transaction.objectStore(this.storeName);
      const getRequest = store.get(fileId);
      getRequest.onerror = () => reject(getRequest.error);
      getRequest.onsuccess = () => {
        const record = getRequest.result as
          | StoredHVHFileRecord
          | undefined;
        
        if (!record || mutate(record) === false) return;
        written = true;
        store.put(record);
      };
    });
  }

  private async rewriteRecordAsCopy(
    db: IDBDatabase,
    fileId: FileId,
    mutate: (record: StoredHVHFileRecord) => boolean | void,
  ): Promise<boolean> {
    const record = await this.readRecord(db, fileId);
    if (!record || mutate(record) === false) return false;
    if (record.data instanceof Blob) {
      record.data = await record.data.arrayBuffer();
    }
    await this.putRecord(db, record);
    return true;
  }

  private readRecord(
    db: IDBDatabase,
    fileId: FileId,
  ): Promise<StoredHVHFileRecord | undefined> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      settleOnAbort(transaction, reject);
      const request = transaction.objectStore(this.storeName).get(fileId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  private putRecord(
    db: IDBDatabase,
    record: StoredHVHFileRecord,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      settleOnAbort(transaction, reject);
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => resolve();
      transaction.objectStore(this.storeName).put(record);
    });
  }

  private addFileRecord(
    db: IDBDatabase,
    record: StoredHVHFileRecord,
    deadlineMs?: number,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const settle = (finish: () => void) => {
        clearTimeout(timer);
        finish();
      };
      try {
        
        if (!db.objectStoreNames.contains(this.storeName)) {
          throw new Error(
            `Object store '${this.storeName}' not found. Available stores: ${Array.from(db.objectStoreNames).join(", ")}`,
          );
        }

        const transaction = db.transaction([this.storeName], "readwrite");
        settleOnAbort(transaction, (reason) => settle(() => reject(reason)));
        const store = transaction.objectStore(this.storeName);

        const request = store.add(record);

        request.onerror = () => settle(() => reject(request.error));
        
        transaction.oncomplete = () => settle(resolve);
        if (deadlineMs !== undefined) {
          timer = setTimeout(() => {
            reject(
              new StalledWriteError(`write unsettled after ${deadlineMs}ms`),
            );
            try {
              transaction.abort();
            } catch {
              // Already finished: nothing left to release.
            }
          }, deadlineMs);
        }
      } catch (error) {
        settle(() => reject(error));
      }
    });
  }

  async getHVHFile(id: FileId): Promise<HVHFile | null> {

    if (this.unreadableRecords.has(id)) return null;
    const db = await this.getDatabase();
    const record = await this.readRecord(db, id);
    if (!record) return null;

    this.reportIfUnreadable(record);

    return createHVHFile(fileFromRecord(record), record.fileId, {
      bindSessionAccess: false,
    });
  }

  async getHVHFiles(ids: FileId[]): Promise<HVHFile[]> {
    const results = await Promise.all(
      ids.map((id) => this.getHVHFile(id)),
    );
    return results.filter((file): file is HVHFile => file !== null);
  }

  async getHVHFileStub(id: FileId): Promise<HVHFileStub | null> {
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      settleOnAbort(transaction, reject);
      const store = transaction.objectStore(this.storeName);
      const request = store.get(id);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const record = request.result as StoredHVHFileRecord | undefined;
        if (!record) {
          resolve(null);
          return;
        }

        const fresh = this.isThumbnailFresh(record);

        this.reportIfUnreadable(record);

        const stub: HVHFileStub = {
          id: record.id,
          dataUnavailable: this.unreadableRecords.has(record.id) || undefined,
          name: record.name,
          type: record.type,
          size: record.size,
          lastModified: record.lastModified,
          quickKey: record.quickKey,
          thumbnailUrl: fresh ? record.thumbnail : undefined,
          processedFile:
            record.isEncrypted === undefined
              ? undefined
              : {
                  pages: [],
                  isEncrypted: record.isEncrypted,
                  requiresOpeningPassword: record.requiresOpeningPassword,
                },
          localFilePath: record.localFilePath,
          diskSyncedSize: record.diskSyncedSize,
          diskSyncedModifiedMs: record.diskSyncedModifiedMs,
          orphanedFilePath: record.orphanedFilePath,
          diskConflictAt: record.diskConflictAt,
          diskReloadedAt: record.diskReloadedAt,
          isDirty: record.isDirty,
          isLeaf: record.isLeaf,
          remoteStorageId: record.remoteStorageId,
          remoteStorageUpdatedAt: record.remoteStorageUpdatedAt,
          remoteOwnerUsername: record.remoteOwnerUsername,
          remoteOwnedByCurrentUser: record.remoteOwnedByCurrentUser,
          remoteAccessRole: record.remoteAccessRole,
          remoteSharedViaLink: record.remoteSharedViaLink,
          remoteHasShareLinks: record.remoteHasShareLinks,
          remoteShareToken: record.remoteShareToken,
          versionNumber: record.versionNumber,
          originalFileId: record.originalFileId,
          parentFileId: record.parentFileId,
          toolHistory: record.toolHistory,
          derivedFromTool:
            record.derivedFromTool ?? legacyDerivedFromTool(record),
          sourceFileIds: record.sourceFileIds,
          folderId: record.folderId ?? null,
          createdAt: record.createdAt || Date.now(),
          classificationLabels: record.classificationLabels,
          classificationConfidence: record.classificationConfidence,
          classificationLocked: record.classificationLocked,
        };

        resolve(stub);
      };
    });
  }

  async getAllHVHFileStubs(): Promise<HVHFileStub[]> {
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      settleOnAbort(transaction, reject);
      const store = transaction.objectStore(this.storeName);
      const request = store.openCursor();
      const stubs: HVHFileStub[] = [];

      const tobump: FileId[] = [];
      const toexpire: FileId[] = [];

      request.onerror = () => reject(request.error);
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          const record = cursor.value as StoredHVHFileRecord;
          if (record && record.name && typeof record.size === "number") {
            const fresh = this.isThumbnailFresh(record);
            if (
              record.thumbnail &&
              maintenanceMayRewrite(record, this.blobValuesSupported)
            ) {
              if (shouldBumpThumbnailTtl(record)) tobump.push(record.id);
              else if (!fresh) toexpire.push(record.id);
            }
            this.reportIfUnreadable(record);
            stubs.push({
              id: record.id,
              dataUnavailable:
                this.unreadableRecords.has(record.id) || undefined,
              name: record.name,
              type: record.type,
              size: record.size,
              lastModified: record.lastModified,
              quickKey: record.quickKey,
              thumbnailUrl: fresh ? record.thumbnail : undefined,
              processedFile:
                record.isEncrypted === undefined
                  ? undefined
                  : {
                      pages: [],
                      isEncrypted: record.isEncrypted,
                      requiresOpeningPassword: record.requiresOpeningPassword,
                    },
              localFilePath: record.localFilePath,
              diskSyncedSize: record.diskSyncedSize,
              diskSyncedModifiedMs: record.diskSyncedModifiedMs,
              orphanedFilePath: record.orphanedFilePath,
              diskConflictAt: record.diskConflictAt,
              diskReloadedAt: record.diskReloadedAt,
              isDirty: record.isDirty,
              isLeaf: record.isLeaf,
              remoteStorageId: record.remoteStorageId,
              remoteStorageUpdatedAt: record.remoteStorageUpdatedAt,
              remoteOwnerUsername: record.remoteOwnerUsername,
              remoteOwnedByCurrentUser: record.remoteOwnedByCurrentUser,
              remoteAccessRole: record.remoteAccessRole,
              remoteSharedViaLink: record.remoteSharedViaLink,
              remoteHasShareLinks: record.remoteHasShareLinks,
              remoteShareToken: record.remoteShareToken,
              versionNumber: record.versionNumber || 1,
              originalFileId: record.originalFileId || record.id,
              parentFileId: record.parentFileId,
              toolHistory: record.toolHistory || [],
              derivedFromTool:
                record.derivedFromTool ?? legacyDerivedFromTool(record),
              sourceFileIds: record.sourceFileIds,
              folderId: record.folderId ?? null,
              createdAt: record.createdAt || Date.now(),
              classificationLabels: record.classificationLabels,
              classificationConfidence: record.classificationConfidence,
              classificationLocked: record.classificationLocked,
            });
          }
          cursor.continue();
        } else {

          if (tobump.length > 0) {
            void this.bumpThumbnailTTL(tobump).catch((e) =>
              console.warn("[fileStorage] thumbnail TTL bump failed", e),
            );
          }
          if (toexpire.length > 0) {
            void this.bumpThumbnailTTL(toexpire, true).catch((e) =>
              console.warn("[fileStorage] thumbnail expire failed", e),
            );
          }
          resolve(stubs);
        }
      };
    });
  }

  async getHistoryChainStubs(
    originalFileId: FileId,
  ): Promise<HVHFileStub[]> {
    const stubs = await this.getAllHVHFileStubs();
    return stubs
      .filter((stub) => (stub.originalFileId || stub.id) === originalFileId)
      .sort((a, b) => (a.versionNumber || 1) - (b.versionNumber || 1));
  }

  async getLeafHVHFileStubs(): Promise<HVHFileStub[]> {
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      settleOnAbort(transaction, reject);
      const store = transaction.objectStore(this.storeName);
      const request = store.openCursor();
      const leafStubs: HVHFileStub[] = [];
      const tobump: FileId[] = [];
      const toexpire: FileId[] = [];

      request.onerror = () => reject(request.error);
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          const record = cursor.value as StoredHVHFileRecord;
          
          if (
            record &&
            record.name &&
            typeof record.size === "number" &&
            record.isLeaf !== false
          ) {
            const fresh = this.isThumbnailFresh(record);
            if (
              record.thumbnail &&
              maintenanceMayRewrite(record, this.blobValuesSupported)
            ) {
              if (shouldBumpThumbnailTtl(record)) tobump.push(record.id);
              else if (!fresh) toexpire.push(record.id);
            }
            this.reportIfUnreadable(record);
            leafStubs.push({
              id: record.id,
              dataUnavailable:
                this.unreadableRecords.has(record.id) || undefined,
              name: record.name,
              type: record.type,
              size: record.size,
              lastModified: record.lastModified,
              quickKey: record.quickKey,
              thumbnailUrl: fresh ? record.thumbnail : undefined,
              processedFile:
                record.isEncrypted === undefined
                  ? undefined
                  : {
                      pages: [],
                      isEncrypted: record.isEncrypted,
                      requiresOpeningPassword: record.requiresOpeningPassword,
                    },
              localFilePath: record.localFilePath,
              diskSyncedSize: record.diskSyncedSize,
              diskSyncedModifiedMs: record.diskSyncedModifiedMs,
              orphanedFilePath: record.orphanedFilePath,
              diskConflictAt: record.diskConflictAt,
              diskReloadedAt: record.diskReloadedAt,
              isDirty: record.isDirty,
              isLeaf: record.isLeaf,
              remoteStorageId: record.remoteStorageId,
              remoteStorageUpdatedAt: record.remoteStorageUpdatedAt,
              remoteOwnerUsername: record.remoteOwnerUsername,
              remoteOwnedByCurrentUser: record.remoteOwnedByCurrentUser,
              remoteAccessRole: record.remoteAccessRole,
              remoteSharedViaLink: record.remoteSharedViaLink,
              remoteHasShareLinks: record.remoteHasShareLinks,
              remoteShareToken: record.remoteShareToken,
              versionNumber: record.versionNumber || 1,
              originalFileId: record.originalFileId || record.id,
              parentFileId: record.parentFileId,
              toolHistory: record.toolHistory || [],
              derivedFromTool:
                record.derivedFromTool ?? legacyDerivedFromTool(record),
              sourceFileIds: record.sourceFileIds,
              folderId: record.folderId ?? null,
              createdAt: record.createdAt || Date.now(),
              classificationLabels: record.classificationLabels,
              classificationConfidence: record.classificationConfidence,
              classificationLocked: record.classificationLocked,
            });
          }
          cursor.continue();
        } else {
          if (tobump.length > 0) {
            void this.bumpThumbnailTTL(tobump).catch((e) =>
              console.warn("[fileStorage] thumbnail TTL bump failed", e),
            );
          }
          if (toexpire.length > 0) {
            void this.bumpThumbnailTTL(toexpire, true).catch((e) =>
              console.warn("[fileStorage] thumbnail expire failed", e),
            );
          }
          resolve(leafStubs);
        }
      };
    });
  }

  async moveFilesToFolder(
    fileIds: FileId[],
    folderId: FolderId | null,
  ): Promise<FileId[]> {
    if (fileIds.length === 0) return [];
    const db = await this.getDatabase();
    const updated: FileId[] = [];

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Move transaction aborted"));

      fileIds.forEach((id) => {
        const request = store.get(id);
        request.onsuccess = () => {
          const record = request.result as StoredHVHFileRecord | undefined;
          if (!record) return;
          record.folderId = folderId;
          store.put(record);
          updated.push(id);
        };
        request.onerror = () => reject(request.error);
      });
    });

    return updated;
  }

  async clearFolderForFiles(folderIds: FolderId[]): Promise<number> {
    if (folderIds.length === 0) return 0;
    const db = await this.getDatabase();
    let cleared = 0;

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      const index = store.index("folderId");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(
          transaction.error ?? new Error("Clear folder transaction aborted"),
        );

      for (const folderId of folderIds) {
        const cursorRequest = index.openCursor(IDBKeyRange.only(folderId));
        cursorRequest.onerror = () => reject(cursorRequest.error);
        cursorRequest.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest)
            .result as IDBCursorWithValue | null;
          if (!cursor) return;
          const record = cursor.value as StoredHVHFileRecord;
          record.folderId = null;
          cursor.update(record);
          cleared += 1;
          cursor.continue();
        };
      }
    });

    return cleared;
  }

  async orphanedAncestorIds(deleting: FileId[]): Promise<FileId[]> {
    if (deleting.length === 0) return [];
    const stubs = await this.getAllHVHFileStubs();
    const byId = new Map(stubs.map((s) => [s.id as string, s]));
    const doomed = new Set(deleting.map(String));

    const keep = new Set<string>();
    for (const stub of stubs) {
      if (doomed.has(stub.id)) continue;
      let cursor = stub.parentFileId as string | undefined;
      while (cursor && !keep.has(cursor)) {
        keep.add(cursor);
        cursor = byId.get(cursor)?.parentFileId;
      }
    }

    const orphans: FileId[] = [];
    for (const id of deleting) {
      let cursor = byId.get(String(id))?.parentFileId as string | undefined;
      while (cursor) {
        if (!keep.has(cursor) && !doomed.has(cursor) && byId.has(cursor)) {
          doomed.add(cursor);
          orphans.push(cursor as FileId);
        }
        cursor = byId.get(cursor)?.parentFileId;
      }
    }
    return orphans;
  }

  async deleteHVHFile(id: FileId): Promise<void> {
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");

      settleOnAbort(transaction, reject);
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => resolve();
      transaction.objectStore(this.storeName).delete(id);
    });
  }

  async deleteMultipleHVHFiles(ids: FileId[]): Promise<void> {
    if (ids.length === 0) return;
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Transaction aborted"));
      ids.forEach((id) => store.delete(id));
    });
  }

  async updateThumbnail(
    id: FileId,
    thumbnail: string,
    isEncrypted?: boolean,
  ): Promise<boolean> {
    
    try {
      return await this.updateRecord(id, (record) => {
        record.thumbnail = thumbnail;
        record.thumbnailStoredAt = Date.now();
        if (isEncrypted !== undefined) record.isEncrypted = isEncrypted;
      });
    } catch (error) {
      console.error("Failed to update thumbnail:", error);
      return false;
    }
  }

  async clearAll(): Promise<void> {
    const db = await this.getDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      settleOnAbort(transaction, reject);
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getStorageStats(): Promise<StorageStats> {
    let used: number;
    let fileCount: number;
    let available = 0;
    let quota: number | undefined;

    try {
      
      if ("storage" in navigator && "estimate" in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        quota = estimate.quota;
        available = estimate.quota || 0;
      }

      const stubs = await this.getAllHVHFileStubs();
      used = stubs.reduce((total, stub) => total + (stub?.size || 0), 0);
      fileCount = stubs.length;

      if (quota) {
        available = quota - used;
      }
    } catch (error) {
      console.warn("Could not get storage stats:", error);
      used = 0;
      fileCount = 0;
    }

    return {
      used,
      available,
      fileCount,
      quota,
    };
  }

  async createBlobUrl(id: FileId): Promise<string | null> {
    try {
      const db = await this.getDatabase();
      const record = await this.readRecord(db, id);
      if (!record) return null;

      const blob =
        record.data instanceof Blob
          ? record.data
          : new Blob([record.data], { type: record.type });
      return URL.createObjectURL(blob);
    } catch (error) {
      console.warn(`Failed to create blob URL for ${id}:`, error);
      return null;
    }
  }

  async markFileAsProcessed(fileId: FileId): Promise<boolean> {
    try {
      return await this.updateRecord(fileId, (record) => {
        record.isLeaf = false;
      });
    } catch (error) {
      console.error("Failed to mark file as processed:", error);
      return false;
    }
  }

  async persistVersionedOutputs(
    inputFileIds: FileId[],
    outputHVHFiles: HVHFile[],
    outputHVHFileStubs: HVHFileStub[],
  ): Promise<void> {
    if (outputHVHFiles.length !== outputHVHFileStubs.length) {
      throw new Error(
        `Mismatch between output files (${outputHVHFiles.length}) and stubs (${outputHVHFileStubs.length})`,
      );
    }

    const allV1 = outputHVHFileStubs.every(
      (stub) => stub.versionNumber === 1,
    );
    if (!allV1) {
      await Promise.all(
        inputFileIds.map((fileId) =>
          this.markFileAsProcessed(fileId).catch((error) => {
            
            console.warn(`Failed to mark file ${fileId} as processed:`, error);
          }),
        ),
      );
    }

    await Promise.all(
      outputHVHFiles.map((file, i) =>
        this.storeHVHFile(file, outputHVHFileStubs[i]).catch(
          (error) =>
            console.error(
              "Failed to persist output file to storage:",
              file.name,
              error,
            ),
        ),
      ),
    );
  }

  async markFileAsLeaf(fileId: FileId): Promise<boolean> {
    try {
      return await this.updateRecord(fileId, (record) => {
        record.isLeaf = true;
      });
    } catch (error) {
      console.error("Failed to mark file as leaf:", error);
      return false;
    }
  }

  async updateFileMetadata(
    fileId: FileId,
    updates: Partial<StoredHVHFileRecord>,
  ): Promise<boolean> {
    try {
      return await this.updateRecord(fileId, (record) => {
        Object.assign(record, updates);
      });
    } catch (error) {
      console.error("Failed to update file metadata:", error);
      return false;
    }
  }
}

export const fileStorage = new FileStorageService();

export function useFileStorage() {
  return fileStorage;
}
