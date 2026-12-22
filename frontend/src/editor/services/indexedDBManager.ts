

export interface DatabaseConfig {
  name: string;
  version: number;
  stores: {
    name: string;
    keyPath?: string | string[];
    autoIncrement?: boolean;
    indexes?: {
      name: string;
      keyPath: string | string[];
      unique: boolean;
    }[];
  }[];
}

const BLOCKED_GRACE_MS = 5000;

class IndexedDBManager {
  private static instance: IndexedDBManager;
  private databases = new Map<string, IDBDatabase>();
  private initPromises = new Map<string, Promise<IDBDatabase>>();

  private constructor() {}

  static getInstance(): IndexedDBManager {
    if (!IndexedDBManager.instance) {
      IndexedDBManager.instance = new IndexedDBManager();
    }
    return IndexedDBManager.instance;
  }

  async openDatabase(config: DatabaseConfig): Promise<IDBDatabase> {
    const existingDb = this.databases.get(config.name);
    if (existingDb) {
      return existingDb;
    }

    const existingPromise = this.initPromises.get(config.name);
    if (existingPromise) {
      return existingPromise;
    }

    const initPromise = this.openWithRecovery(config);
    this.initPromises.set(config.name, initPromise);

    try {
      const db = await initPromise;
      this.databases.set(config.name, db);
      return db;
    } catch (error) {
      this.initPromises.delete(config.name);
      throw error;
    }
  }

  private async openWithRecovery(config: DatabaseConfig): Promise<IDBDatabase> {

    if (config.name === "hvh-pdf-files") {
      const existingVersion = await this.getDatabaseVersion(config.name);
      if (existingVersion === 6 || existingVersion === 7) {
        console.warn(
          `Deleting corrupt SaaS v${existingVersion} ${config.name} database. Files will be lost but the app will work.`,
        );
        await this.deleteDatabase(config.name);
      }
    }
    return this.performDatabaseInit(config);
  }

  private performDatabaseInit(config: DatabaseConfig): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      console.log(`Opening IndexedDB: ${config.name} v${config.version}`);
      const request = indexedDB.open(config.name, config.version);

      let settled = false;
      let blockedTimer: ReturnType<typeof setTimeout> | undefined;

      request.onblocked = () => {
        console.warn(
          `Opening ${config.name} is blocked by another connection (another tab on an older version?). ` +
            `Giving up in ${BLOCKED_GRACE_MS}ms if it doesn't yield.`,
        );
        blockedTimer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(
            new Error(
              `Opening ${config.name} was blocked by another connection for ${BLOCKED_GRACE_MS}ms. ` +
                "Close other tabs of this app and reload.",
            ),
          );
        }, BLOCKED_GRACE_MS);
      };

      request.onerror = () => {
        clearTimeout(blockedTimer);
        if (settled) return;
        settled = true;
        console.error(`Failed to open ${config.name}:`, request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        clearTimeout(blockedTimer);
        const db = request.result;

        if (settled) {
          db.close();
          return;
        }
        settled = true;
        console.log(`Successfully opened ${config.name}`);

        db.onversionchange = () => {
          console.warn(
            `${config.name}: another tab requested a version change; closing this connection`,
          );
          this.databases.delete(config.name);
          this.initPromises.delete(config.name);
          db.close();
        };

        db.onclose = () => {
          console.log(`Database ${config.name} closed`);
          this.databases.delete(config.name);
          this.initPromises.delete(config.name);
        };

        resolve(db);
      };

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const oldVersion = event.oldVersion;
        const transaction = request.transaction;

        console.log(
          `Upgrading ${config.name} from v${oldVersion} to v${config.version}`,
        );

        config.stores.forEach((storeConfig) => {
          let store: IDBObjectStore | undefined;

          if (db.objectStoreNames.contains(storeConfig.name)) {
            
            console.log(`Object store '${storeConfig.name}' already exists`);
            store = transaction?.objectStore(storeConfig.name);

            if (storeConfig.indexes && store) {
              storeConfig.indexes.forEach((indexConfig) => {
                if (!store?.indexNames.contains(indexConfig.name)) {
                  store?.createIndex(indexConfig.name, indexConfig.keyPath, {
                    unique: indexConfig.unique,
                  });
                  console.log(
                    `Created index '${indexConfig.name}' on '${storeConfig.name}'`,
                  );
                }
              });
            }
          } else {
            
            const options: IDBObjectStoreParameters = {};
            if (storeConfig.keyPath) {
              options.keyPath = storeConfig.keyPath;
            }
            if (storeConfig.autoIncrement) {
              options.autoIncrement = storeConfig.autoIncrement;
            }

            store = db.createObjectStore(storeConfig.name, options);
            console.log(`Created object store '${storeConfig.name}'`);

            if (storeConfig.indexes) {
              storeConfig.indexes.forEach((indexConfig) => {
                store?.createIndex(indexConfig.name, indexConfig.keyPath, {
                  unique: indexConfig.unique,
                });
                console.log(
                  `Created index '${indexConfig.name}' on '${storeConfig.name}'`,
                );
              });
            }
          }

          if (
            config.name === "hvh-pdf-files" &&
            storeConfig.name === "files" &&
            store
          ) {
            this.migrateFilesStore(store, oldVersion);
          }
        });

        if (config.name === "hvh-pdf-files") {
          for (const orphan of [
            "folder_members",
            "folder_run_states",
            "smart_folders",
          ]) {
            if (db.objectStoreNames.contains(orphan)) {
              db.deleteObjectStore(orphan);
              console.info(`Dropped orphan SaaS store: ${orphan}`);
            }
          }
        }
      };
    });
  }

  private migrateFilesStore(store: IDBObjectStore, oldVersion: number): void {
    if (oldVersion >= 9) return; 

    const cursor = store.openCursor();
    let migrated = 0;

    cursor.onsuccess = (event) => {
      const result = (event.target as IDBRequest)
        .result as IDBCursorWithValue | null;
      if (!result) {
        console.log(`Files-store migration complete (${migrated} records).`);
        return;
      }
      const record = result.value;
      let needsUpdate = false;

      if (oldVersion < 3) {
        if (record.isLeaf === undefined) {
          record.isLeaf = true;
          needsUpdate = true;
        }
        if (record.versionNumber === undefined) {
          record.versionNumber = 1;
          needsUpdate = true;
        }
        if (record.originalFileId === undefined) {
          record.originalFileId = record.id;
          needsUpdate = true;
        }
        if (record.parentFileId === undefined) {
          record.parentFileId = undefined;
          needsUpdate = true;
        }
        if (record.toolHistory === undefined) {
          record.toolHistory = [];
          needsUpdate = true;
        }
      }

      if (record.folderId === undefined) {
        record.folderId = null;
        needsUpdate = true;
      }

      if (needsUpdate) {
        try {
          result.update(record);
          migrated += 1;
        } catch (error) {

          console.error("Failed to migrate record:", record.id, error);
          store.transaction.abort();
          return;
        }
      }
      result.continue();
    };

    cursor.onerror = (event) => {

      const err = (event.target as IDBRequest).error;
      console.error("Files-store migration cursor failed:", err);
      try {
        store.transaction.abort();
      } catch {
        // Already aborted - ignore.
      }
    };
  }

  getDatabase(name: string): IDBDatabase | null {
    return this.databases.get(name) || null;
  }

  closeDatabase(name: string): void {
    const db = this.databases.get(name);
    if (db) {
      db.close();
      this.databases.delete(name);
      this.initPromises.delete(name);
    }
  }

  closeAllDatabases(): void {
    this.databases.forEach((db, name) => {
      console.log(`Closing database: ${name}`);
      db.close();
    });
    this.databases.clear();
    this.initPromises.clear();
  }

  async deleteDatabase(name: string): Promise<void> {
    
    this.closeDatabase(name);

    return new Promise((resolve, reject) => {
      const deleteRequest = indexedDB.deleteDatabase(name);

      let settled = false;
      let blockedTimer: ReturnType<typeof setTimeout> | undefined;

      deleteRequest.onblocked = () => {
        console.warn(
          `Deleting ${name} is blocked by another connection; giving up in ${BLOCKED_GRACE_MS}ms.`,
        );
        blockedTimer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(
            new Error(
              `Deleting ${name} was blocked by another connection for ${BLOCKED_GRACE_MS}ms.`,
            ),
          );
        }, BLOCKED_GRACE_MS);
      };

      deleteRequest.onerror = () => {
        clearTimeout(blockedTimer);
        if (settled) return;
        settled = true;
        reject(deleteRequest.error);
      };
      deleteRequest.onsuccess = () => {
        clearTimeout(blockedTimer);
        if (settled) return;
        settled = true;
        console.log(`Deleted database: ${name}`);
        resolve();
      };
    });
  }

  async getDatabaseVersion(name: string): Promise<number | null> {
    return new Promise((resolve) => {

      const giveUp = setTimeout(() => {
        console.warn(
          `Version probe for ${name} did not answer in ${BLOCKED_GRACE_MS}ms; proceeding without it.`,
        );
        resolve(null);
      }, BLOCKED_GRACE_MS);
      const request = indexedDB.open(name);
      request.onsuccess = () => {
        clearTimeout(giveUp);
        const db = request.result;
        const version = db.version;
        db.close();
        resolve(version);
      };
      request.onerror = () => {
        clearTimeout(giveUp);
        resolve(null);
      };
      request.onupgradeneeded = () => {
        
        request.transaction?.abort();
        clearTimeout(giveUp);
        resolve(null);
      };
    });
  }
}

export const DATABASE_CONFIGS = {
  FILES: {
    name: "hvh-pdf-files",

    version: 11,
    stores: [
      {
        name: "files",
        keyPath: "id",
        indexes: [
          { name: "name", keyPath: "name", unique: false },
          { name: "lastModified", keyPath: "lastModified", unique: false },
          { name: "originalFileId", keyPath: "originalFileId", unique: false },
          { name: "parentFileId", keyPath: "parentFileId", unique: false },
          { name: "versionNumber", keyPath: "versionNumber", unique: false },
          { name: "folderId", keyPath: "folderId", unique: false },
        ],
      },
      {
        name: "folders",
        keyPath: "id",
        indexes: [
          {
            name: "parentFolderId",
            keyPath: "parentFolderId",
            unique: false,
          },
          { name: "name", keyPath: "name", unique: false },
          { name: "createdAt", keyPath: "createdAt", unique: false },
        ],
      },
      {
        name: "local_folders",
        keyPath: "id",
        indexes: [{ name: "name", keyPath: "name", unique: false }],
      },

      {
        name: "virtual_folders",
        keyPath: "id",
        indexes: [
          {
            name: "parentFolderId",
            keyPath: "parentFolderId",
            unique: false,
          },
          { name: "name", keyPath: "name", unique: false },
          { name: "createdAt", keyPath: "createdAt", unique: false },
        ],
      },
    ],
  } as DatabaseConfig,

  DRAFTS: {
    name: "hvh-pdf-drafts",
    version: 1,
    stores: [
      {
        name: "drafts",
        keyPath: "id",
      },
    ],
  } as DatabaseConfig,

  PREFERENCES: {
    name: "hvh-pdf-preferences",
    version: 1,
    stores: [
      {
        name: "preferences",
        keyPath: "key",
      },
    ],
  } as DatabaseConfig,

  PDF_PROBE: {
    name: "hvh-pdf-probe",
    version: 1,
    stores: [{ name: "facts", keyPath: "fileId" }],
  } as DatabaseConfig,
} as const;

export const indexedDBManager = IndexedDBManager.getInstance();
