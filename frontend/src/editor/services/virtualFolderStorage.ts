

import {
  FolderId,
  FolderRecord,
  folderKind,
  createFolderId,
  pickFolderColor,
} from "@editor/types/folder";
import {
  indexedDBManager,
  DATABASE_CONFIGS,
} from "@editor/services/indexedDBManager";

const MAX_FOLDER_DEPTH = 64;

function requireVirtualFolder(folder: FolderRecord): void {
  if (folderKind(folder) !== "virtual") {
    throw new Error(
      `virtualFolderStorage owns virtual folders only; got kind "${folderKind(folder)}" for ${folder.id}`,
    );
  }
}

class VirtualFolderStorageService {
  private readonly dbConfig = DATABASE_CONFIGS.FILES;
  private readonly storeName = "virtual_folders";

  private async getDatabase(): Promise<IDBDatabase> {
    return indexedDBManager.openDatabase(this.dbConfig);
  }

  async getAllFolders(): Promise<FolderRecord[]> {
    const db = await this.getDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () =>
        resolve((request.result as FolderRecord[]) ?? []);
    });
  }

  async getFolder(id: FolderId): Promise<FolderRecord | null> {
    const db = await this.getDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readonly");
      const store = transaction.objectStore(this.storeName);
      const request = store.get(id);
      request.onerror = () => reject(request.error);
      request.onsuccess = () =>
        resolve((request.result as FolderRecord | undefined) ?? null);
    });
  }

  async createFolder(
    name: string,
    parentFolderId: FolderId | null,
  ): Promise<FolderRecord> {
    if (parentFolderId !== null) {
      await this.requireWithinDepth(parentFolderId);
    }
    const now = Date.now();
    const record: FolderRecord = {
      id: createFolderId(),
      kind: "virtual",
      name,
      parentFolderId,
      color: pickFolderColor(name),
      createdAt: now,
      updatedAt: now,
    };
    await this.put(record);
    return record;
  }

  async updateFolder(
    id: FolderId,
    updates: Partial<Pick<FolderRecord, "name" | "color" | "icon">>,
  ): Promise<FolderRecord | null> {
    const existing = await this.getFolder(id);
    if (!existing) return null;
    const next: FolderRecord = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };
    await this.put(next);
    return next;
  }

  async moveFolder(
    id: FolderId,
    newParentId: FolderId | null,
  ): Promise<FolderRecord | null> {
    const existing = await this.getFolder(id);
    if (!existing) return null;
    if (newParentId !== null) {
      if (newParentId === id) {
        throw new Error("Cannot move a folder into itself");
      }
      const ancestors = await this.requireWithinDepth(newParentId);
      if (ancestors.has(id)) {
        throw new Error("Cannot move a folder into its own subtree");
      }
    }
    const next: FolderRecord = {
      ...existing,
      parentFolderId: newParentId,
      updatedAt: Date.now(),
    };
    await this.put(next);
    return next;
  }

  async deleteFolder(id: FolderId): Promise<FolderId[]> {
    const all = await this.getAllFolders();
    const childrenByParent = new Map<FolderId | null, FolderRecord[]>();
    for (const folder of all) {
      const siblings = childrenByParent.get(folder.parentFolderId) ?? [];
      siblings.push(folder);
      childrenByParent.set(folder.parentFolderId, siblings);
    }

    const removed: FolderId[] = [id];
    for (let head = 0; head < removed.length; head++) {
      for (const child of childrenByParent.get(removed[head]) ?? []) {
        removed.push(child.id);
      }
    }
    const db = await this.getDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("virtual folder delete failed"));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("virtual folder delete aborted"));
      for (const folderId of removed) store.delete(folderId);
    });
    return removed;
  }

  async clearAll(): Promise<void> {
    const db = await this.getDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  private async put(record: FolderRecord): Promise<void> {
    requireVirtualFolder(record);
    const db = await this.getDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([this.storeName], "readwrite");
      const store = transaction.objectStore(this.storeName);
      const req = store.put(record);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve();
    });
  }

  private async requireWithinDepth(startId: FolderId): Promise<Set<FolderId>> {

    const byId = new Map(
      (await this.getAllFolders()).map((folder) => [folder.id, folder]),
    );
    const seen = new Set<FolderId>();
    let cursor: FolderId | null = startId;
    while (cursor !== null) {
      if (seen.has(cursor)) {
        throw new Error("Virtual folder hierarchy contains a cycle");
      }
      seen.add(cursor);
      const parent = byId.get(cursor);
      if (parent === undefined) {
        throw new Error(`No virtual folder: ${cursor}`);
      }
      cursor = parent.parentFolderId;
    }

    if (seen.size >= MAX_FOLDER_DEPTH) {
      throw new Error(`Folder depth limit reached (max ${MAX_FOLDER_DEPTH})`);
    }
    return seen;
  }
}

export const virtualFolderStorage = new VirtualFolderStorageService();
