

import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import i18n from "i18next";
import { folderStorage } from "@editor/services/folderStorage";
import { virtualFolderStorage } from "@editor/services/virtualFolderStorage";
import { localFolderStorage } from "@editor/services/localFolderStorage";
import { folderSyncService } from "@editor/services/folderSyncService";
import {
  FolderBreadcrumbEntry,
  FolderId,
  FolderKind,
  FolderRecord,
  FolderTreeNode,
  ROOT_FOLDER_ID,
  createFolderId,
  diskFolderId,
  diskFolderPath,
  folderKind,
  isDiskFolderId,
  pickFolderColor,
} from "@editor/types/folder";
import { directoryKey } from "@editor/services/localFolderStorage";
import { makeDiskDirectory } from "@editor/services/localFolderContents";
import { useIndexedDB } from "@editor/contexts/IndexedDBContext";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { useLocation } from "react-router-dom";
import { isAuthRoute } from "@editor/constants/routes";
import { getFolderChain } from "@editor/utils/folderPath";

interface FolderContextValue {
  folders: FolderRecord[];
  foldersById: Map<FolderId, FolderRecord>;
  tree: FolderTreeNode[];
  loading: boolean;
  error: string | null;
  
  setError: (msg: string | null) => void;

  serverReachable: boolean;

  currentFolderId: FolderId | null;
  setCurrentFolderId: (id: FolderId | null) => void;

  breadcrumbs: FolderBreadcrumbEntry[];

  refresh: () => Promise<void>;
  
  pullFromServer: () => Promise<{
    ok: boolean;
    reason?: "endpoint-missing" | "network" | "server" | "client";
  }>;
  
  createFolder: (
    name: string,
    parentFolderId?: FolderId | null,
    kind?: FolderKind,
  ) => Promise<FolderRecord>;
  renameFolder: (id: FolderId, name: string) => Promise<FolderRecord | null>;
  moveFolder: (
    id: FolderId,
    newParentId: FolderId | null,
  ) => Promise<FolderRecord | null>;
  updateFolderAppearance: (
    id: FolderId,
    appearance: { color?: string; icon?: string | null },
  ) => Promise<FolderRecord | null>;
  deleteFolder: (id: FolderId) => Promise<FolderId[]>;
  
  mountLocalFolder: (directory: string, name: string) => Promise<FolderRecord>;
  registerDiskSubfolders: (parentId: FolderId, records: FolderRecord[]) => void;
  
  resolveDiskFolder: (id: FolderId) => boolean;

  getChildFolderIds: (parentId: FolderId | null) => FolderId[];
  isDescendant: (candidateId: FolderId, ancestorId: FolderId | null) => boolean;
}

const FolderContext = createContext<FolderContextValue | null>(null);

interface FolderProviderProps {
  children: React.ReactNode;
}

function buildTree(folders: FolderRecord[]): FolderTreeNode[] {
  const byParent = new Map<FolderId | null, FolderRecord[]>();
  for (const folder of folders) {
    const list = byParent.get(folder.parentFolderId) ?? [];
    list.push(folder);
    byParent.set(folder.parentFolderId, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }

  const MAX_BUILD_DEPTH = 50;
  const build = (
    parentId: FolderId | null,
    depth: number,
  ): FolderTreeNode[] => {
    if (depth >= MAX_BUILD_DEPTH) return [];
    const direct = byParent.get(parentId) ?? [];
    return direct.map((folder) => ({
      folder,
      depth,
      children: build(folder.id, depth + 1),
    }));
  };
  return build(ROOT_FOLDER_ID, 0);
}

function diskSubfolderRecord(
  path: string,
  name: string,
  parentFolderId: FolderId,
): FolderRecord {
  const now = Date.now();
  return {
    id: diskFolderId(path),
    kind: "local",
    name,
    parentFolderId,
    directory: path,
    color: pickFolderColor(name),
    createdAt: now,
    updatedAt: now,
  };
}

function formatServerError(err: unknown): string {
  if (err && typeof err === "object" && "response" in err) {
    const response = (
      err as {
        response?: {
          status?: number;
          data?: {
            message?: string;
            error?: string;
            errors?: { defaultMessage?: string }[];
          };
        };
      }
    ).response;
    const status = response?.status;
    const msg =
      response?.data?.message ??
      response?.data?.error ??
      response?.data?.errors?.[0]?.defaultMessage;
    if (msg) return status ? `${msg} (HTTP ${status})` : msg;
  }
  return err instanceof Error
    ? err.message
    : i18n.t(
        "filesPage.error.folderOperationFailed",
        "Folder operation failed",
      );
}

function reachabilityFromError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status !== undefined && status >= 400 && status < 500;
}

function collectLocalSubtreeIds(
  rootId: FolderId,
  folders: FolderRecord[],
): Set<FolderId> {
  const childrenByParent = new Map<FolderId, FolderId[]>();
  for (const f of folders) {
    if (f.parentFolderId === null) continue;
    const list = childrenByParent.get(f.parentFolderId) ?? [];
    list.push(f.id);
    childrenByParent.set(f.parentFolderId, list);
  }
  const result = new Set<FolderId>([rootId]);
  const stack: FolderId[] = [rootId];
  const MAX_LOCAL_SUBTREE_NODES = 10_000;
  while (stack.length > 0 && result.size < MAX_LOCAL_SUBTREE_NODES) {
    const cur = stack.pop()!;
    const children = childrenByParent.get(cur);
    if (!children) continue;
    for (const childId of children) {
      if (!result.has(childId)) {
        result.add(childId);
        stack.push(childId);
      }
    }
  }
  return result;
}

function errorStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status;
}

function shouldStrandedReset(
  currentId: FolderId,
  removedSet: Set<FolderId>,
  folders: FolderRecord[],
): boolean {
  const byId = new Map(folders.map((f) => [f.id, f]));
  let cursor: FolderId | null = currentId;

  for (let i = 0; i < 50 && cursor; i++) {
    if (removedSet.has(cursor)) return true;
    const node = byId.get(cursor);
    cursor = node?.parentFolderId ?? null;
  }
  return false;
}

export function FolderProvider({ children }: FolderProviderProps) {
  const localOnly = useLocalProcessingOnly();
  const [storedFolders, setFolders] = useState<FolderRecord[]>([]);
  
  const [diskSubfolders, setDiskSubfolders] = useState<
    Map<FolderId, FolderRecord[]>
  >(() => new Map());
  const folders = useMemo(() => {
    const known = new Set(storedFolders.map((f) => f.id));
    const synthesized: FolderRecord[] = [];
    for (const records of diskSubfolders.values()) {
      for (const record of records) {
        if (!known.has(record.id)) {
          known.add(record.id);
          synthesized.push(record);
        }
      }
    }
    const combined = synthesized.length
      ? [...storedFolders, ...synthesized]
      : storedFolders;
    return localOnly
      ? combined.filter((folder) => folderKind(folder) !== "server")
      : combined;
  }, [storedFolders, diskSubfolders, localOnly]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [serverReachable, setServerReachable] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<FolderId | null>(
    ROOT_FOLDER_ID,
  );
  
  const [folderRevision, setFolderRevision] = useState(0);
  const bumpFolderRevision = useCallback(() => {
    setFolderRevision((r) => r + 1);
  }, []);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const serverSnapshotVersion = useRef(0);

  const refresh = useCallback(async () => {
    const versionAtStart = serverSnapshotVersion.current;
    setLoading(true);
    try {
      
      const [server, virtual, local] = await Promise.all([
        folderStorage.getAllFolders(),
        virtualFolderStorage.getAllFolders(),
        localFolderStorage.getAllFolders(),
      ]);
      if (!mountedRef.current) return;
      setFolders((current) =>
        serverSnapshotVersion.current === versionAtStart
          ? [...server, ...virtual, ...local]
          : [
              ...current.filter((folder) => folderKind(folder) === "server"),
              ...virtual,
              ...local,
            ],
      );
    } catch (err) {
      console.error("[FolderContext] cache read failed", err);
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, folderRevision]);

  type PullResult = {
    ok: boolean;
    reason?: "endpoint-missing" | "network" | "server" | "client";
  };
  const pullInFlight = useRef<Promise<PullResult> | null>(null);

  const pullFromServer = useCallback(async (): Promise<PullResult> => {
    if (pullInFlight.current) return pullInFlight.current;
    const promise: Promise<PullResult> = (async () => {
      let remote: FolderRecord[];
      try {
        remote = await folderSyncService.list();
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status === 404) {

          if (mountedRef.current) setServerReachable(false);
          return { ok: false, reason: "endpoint-missing" };
        }
        if (mountedRef.current) {
          setServerReachable(false);

          if (status === undefined || status >= 500) {
            console.warn("[FolderContext] pullFromServer failed", err);
            setError(
              i18n.t(
                "filesPage.error.folderSyncFailed",
                "Folder sync failed: {{message}}",
                { message: formatServerError(err) },
              ),
            );
          }
        }

        const reason: PullResult["reason"] =
          status && status >= 500 ? "server" : status ? "client" : "network";
        return { ok: false, reason };
      }

      try {
        await folderStorage.replaceAll(remote);
      } catch (cacheErr) {

        console.warn("[FolderContext] cache replace failed", cacheErr);
      }
      if (mountedRef.current) {
        serverSnapshotVersion.current += 1;
        
        setFolders((prev) => [
          ...remote,
          ...prev.filter((f) => folderKind(f) !== "server"),
        ]);
        setServerReachable(true);
        setError(null);
      }
      bumpFolderRevision();
      return { ok: true };
    })();
    pullInFlight.current = promise;
    try {
      return await promise;
    } finally {
      pullInFlight.current = null;
    }
  }, [bumpFolderRevision]);

  const { config: appConfig } = useAppConfig();
  const storageBackedByServer = appConfig?.storageEnabled === true;

  const location = useLocation();
  const onAuthRoute = isAuthRoute(location.pathname);

  const user: unknown = null;
  const isAnonymous = false;
  useEffect(() => {

    if (!storageBackedByServer || onAuthRoute || !user || isAnonymous) return;
    void pullFromServer();
  }, [pullFromServer, storageBackedByServer, onAuthRoute, user, isAnonymous]);

  const foldersById = useMemo(() => {
    const map = new Map<FolderId, FolderRecord>();
    for (const folder of folders) map.set(folder.id, folder);
    return map;
  }, [folders]);

  const tree = useMemo(() => buildTree(folders), [folders]);

  const breadcrumbs = useMemo<FolderBreadcrumbEntry[]>(() => {

    return [
      { id: ROOT_FOLDER_ID, name: "All files" },
      ...getFolderChain(currentFolderId, foldersById).map(({ id, name }) => ({
        id,
        name,
      })),
    ];
  }, [currentFolderId, foldersById]);

  const getChildFolderIds = useCallback(
    (parentId: FolderId | null): FolderId[] =>
      folders.filter((f) => f.parentFolderId === parentId).map((f) => f.id),
    [folders],
  );

  const isDescendant = useCallback(
    (candidateId: FolderId, ancestorId: FolderId | null): boolean => {
      if (ancestorId === null) return true;
      let cursor: FolderId | null = candidateId;
      const seen = new Set<FolderId>();
      while (cursor !== null) {
        if (cursor === ancestorId) return true;
        if (seen.has(cursor)) return false;
        seen.add(cursor);
        cursor = foldersById.get(cursor)?.parentFolderId ?? null;
      }
      return false;
    },
    [foldersById],
  );

  const { clearFolderForFiles } = useIndexedDB();

  const handleStaleFolder = useCallback(
    (staleId: FolderId, foldersSnapshot: FolderRecord[]) => {
      const subtree = collectLocalSubtreeIds(staleId, foldersSnapshot);
      if (mountedRef.current) {
        setServerReachable(true);
        setError(null);
        setFolders((prev) => prev.filter((f) => !subtree.has(f.id)));
        if (
          currentFolderId !== null &&
          shouldStrandedReset(currentFolderId, subtree, foldersSnapshot)
        ) {
          setCurrentFolderId(ROOT_FOLDER_ID);
        }
      }
      const subtreeIds = [...subtree];
      
      void folderStorage
        .removeFolders(subtreeIds)
        .catch((e) => console.warn("[FolderContext] stale cache cleanup", e));
      void clearFolderForFiles(subtreeIds).catch((e) =>
        console.warn("[FolderContext] stale file-folder cleanup", e),
      );
      bumpFolderRevision();
      void pullFromServer();
    },
    [bumpFolderRevision, clearFolderForFiles, currentFolderId, pullFromServer],
  );

  const runFolderMutation = useCallback(
    async <T,>(
      serverOp: () => Promise<T>,
      onSuccess: (result: T) => void | Promise<void>,
      staleFolderId: FolderId | null = null,
    ): Promise<T | null> => {
      let result: T;
      try {
        result = await serverOp();
      } catch (err) {
        if (errorStatus(err) === 404 && staleFolderId !== null) {

          handleStaleFolder(staleFolderId, folders);
          return null;
        }
        if (mountedRef.current) {
          setServerReachable(reachabilityFromError(err));
          setError(formatServerError(err));
        }
        throw err;
      }
      if (mountedRef.current) {
        setServerReachable(true);
        setError(null);
      }
      try {
        await onSuccess(result);
      } catch (cacheErr) {
        
        console.warn("[FolderContext] cache update after mutation", cacheErr);
      }
      bumpFolderRevision();
      return result;
    },
    [bumpFolderRevision, folders, handleStaleFolder],
  );

  const requireKind = useCallback(
    (id: FolderId): FolderKind => {
      const folder = foldersById.get(id);
      if (!folder) throw new Error(`Unknown folder: ${id}`);
      return folderKind(folder);
    },
    [foldersById],
  );

  const createFolder = useCallback(
    async (
      name: string,
      parentFolderId: FolderId | null = currentFolderId,
      kind?: FolderKind,
    ): Promise<FolderRecord> => {
      
      const effectiveKind: FolderKind =
        parentFolderId !== null
          ? requireKind(parentFolderId)
          : (kind ?? "server");
      if (effectiveKind === "local") {

        const parent = parentFolderId ? foldersById.get(parentFolderId) : null;
        if (!parent?.directory) {
          throw new Error(
            i18n.t(
              "filesPage.error.createOutsideMount",
              "Cannot create a folder outside a mounted directory",
            ),
          );
        }
        const path = await makeDiskDirectory(parent.directory, name);
        if (path === null) {
          throw new Error(
            i18n.t(
              "filesPage.error.diskFoldersUnsupported",
              "This build cannot create folders on disk",
            ),
          );
        }
        const record = diskSubfolderRecord(path, name, parent.id);
        if (mountedRef.current) {
          setDiskSubfolders((prev) => {
            const next = new Map(prev);
            const siblings = (next.get(parent.id) ?? []).filter(
              (f) => f.id !== record.id,
            );
            next.set(parent.id, [...siblings, record]);
            return next;
          });
          setError(null);
        }
        bumpFolderRevision();
        return record;
      }
      if (effectiveKind === "virtual") {
        const record = await virtualFolderStorage.createFolder(
          name,
          parentFolderId,
        );
        if (mountedRef.current) {
          setFolders((prev) => [...prev, record]);
          setError(null);
        }
        bumpFolderRevision();
        return record;
      }
      const color = pickFolderColor(name);
      
      const id = createFolderId();
      const result = await runFolderMutation(
        () =>
          folderSyncService.create({
            id,
            name,
            parentFolderId,
            color,
          }),
        async (record) => {
          setFolders((prev) => [
            ...prev.filter((f) => f.id !== record.id),
            record,
          ]);
          await folderStorage.upsertFolder(record);
        },
      );
      
      if (result === null) {
        throw new Error("createFolder unexpectedly returned null");
      }
      return result;
    },
    [
      currentFolderId,
      requireKind,
      storageBackedByServer,
      bumpFolderRevision,
      runFolderMutation,
    ],
  );

  const applyOwnedRecord = useCallback(
    (record: FolderRecord | null): FolderRecord | null => {
      if (record !== null && mountedRef.current) {
        setFolders((prev) =>
          prev.map((f) => (f.id === record.id ? record : f)),
        );
        setError(null);
      }
      bumpFolderRevision();
      return record;
    },
    [bumpFolderRevision],
  );

  const renameFolder = useCallback(
    async (id: FolderId, name: string) => {
      const kind = requireKind(id);
      if (kind === "local") {
        throw new Error("A local folder takes its name from its directory");
      }
      if (kind === "virtual") {
        return applyOwnedRecord(
          await virtualFolderStorage.updateFolder(id, { name }),
        );
      }
      return runFolderMutation(
        () => folderSyncService.update(id, { name }),
        async (record) => {
          setFolders((prev) =>
            prev.map((f) => (f.id === record.id ? record : f)),
          );
          await folderStorage.upsertFolder(record);
        },
        id,
      );
    },
    [applyOwnedRecord, requireKind, runFolderMutation],
  );

  const moveFolder = useCallback(
    async (id: FolderId, newParentId: FolderId | null) => {
      const kind = requireKind(id);
      if (newParentId !== null && requireKind(newParentId) !== kind) {
        throw new Error(
          i18n.t(
            "filesPage.error.moveAcrossKinds",
            "Folders can only move within their own kind",
          ),
        );
      }
      if (kind === "local") {
        throw new Error(
          i18n.t(
            "filesPage.error.moveLocalFolder",
            "A local folder sits where its directory sits",
          ),
        );
      }
      if (kind === "virtual") {
        return applyOwnedRecord(
          await virtualFolderStorage.moveFolder(id, newParentId),
        );
      }
      return runFolderMutation(
        () =>
          folderSyncService.update(id, {
            reparent: true,
            parentFolderId: newParentId,
          }),
        async (record) => {
          setFolders((prev) =>
            prev.map((f) => (f.id === record.id ? record : f)),
          );
          await folderStorage.upsertFolder(record);
        },
        id,
      );
    },
    [applyOwnedRecord, requireKind, runFolderMutation],
  );

  const updateFolderAppearance = useCallback(
    async (
      id: FolderId,
      appearance: { color?: string; icon?: string | null },
    ) => {
      const kind = requireKind(id);
      if (kind === "local") {
        throw new Error(
          i18n.t(
            "filesPage.error.recolourLocalFolder",
            "Local folders cannot be recoloured yet",
          ),
        );
      }
      if (kind === "virtual") {

        const updates: { color?: string; icon?: string } = {};
        if (appearance.color !== undefined) updates.color = appearance.color;
        if (appearance.icon !== undefined) {
          updates.icon = appearance.icon ?? undefined;
        }
        return applyOwnedRecord(
          await virtualFolderStorage.updateFolder(id, updates),
        );
      }
      return runFolderMutation(
        () =>
          folderSyncService.update(id, {
            color: appearance.color,
            icon: appearance.icon,
          }),
        async (record) => {
          setFolders((prev) =>
            prev.map((f) => (f.id === record.id ? record : f)),
          );
          await folderStorage.upsertFolder(record);
        },
        id,
      );
    },
    [applyOwnedRecord, requireKind, runFolderMutation],
  );

  const deleteFolder = useCallback(
    async (id: FolderId): Promise<FolderId[]> => {
      const kind = requireKind(id);
      if (kind === "local") {
        if (isDiskFolderId(id)) {
          throw new Error(
            i18n.t(
              "filesPage.error.removeDiskSubfolder",
              "Subfolders of a mounted directory are removed on disk",
            ),
          );
        }
        
        await localFolderStorage.removeFolder(id);
        if (mountedRef.current) {
          setError(null);
          setFolders((prev) => prev.filter((f) => f.id !== id));
          if (currentFolderId === id) {
            setCurrentFolderId(ROOT_FOLDER_ID);
          }
        }
        bumpFolderRevision();
        return [id];
      }
      if (kind === "virtual") {
        
        const removed = await virtualFolderStorage.deleteFolder(id);
        const removedSet = new Set(removed);
        if (mountedRef.current) {
          setError(null);
          setFolders((prev) => prev.filter((f) => !removedSet.has(f.id)));
          if (
            currentFolderId &&
            shouldStrandedReset(currentFolderId, removedSet, folders)
          ) {
            setCurrentFolderId(ROOT_FOLDER_ID);
          }
        }
        bumpFolderRevision();
        await clearFolderForFiles(removed).catch((e) =>
          console.warn("[FolderContext] virtual folder file cleanup", e),
        );
        return removed;
      }

      let removed: FolderId[];
      try {
        removed = await folderSyncService.delete(id);
      } catch (err) {
        if (errorStatus(err) === 404) {
          
          handleStaleFolder(id, folders);
          return [id];
        }
        if (mountedRef.current) {
          setServerReachable(reachabilityFromError(err));
          setError(formatServerError(err));
        }
        throw err;
      }
      const removedSet = new Set(removed);
      if (mountedRef.current) {
        setServerReachable(true);
        setError(null);
        setFolders((prev) => prev.filter((f) => !removedSet.has(f.id)));

        if (
          currentFolderId &&
          shouldStrandedReset(currentFolderId, removedSet, folders)
        ) {
          setCurrentFolderId(ROOT_FOLDER_ID);
        }
      }
      bumpFolderRevision();

      const [cacheResult, filesResult] = await Promise.allSettled([
        folderStorage.removeFolders(removed),
        clearFolderForFiles(removed),
      ]);
      if (cacheResult.status === "rejected") {
        console.warn(
          "[FolderContext] folder cache cleanup failed after server delete",
          cacheResult.reason,
        );
      }
      if (filesResult.status === "rejected") {
        console.warn(
          "[FolderContext] file folderId cleanup failed after server delete",
          filesResult.reason,
        );
        if (mountedRef.current) {
          setError(
            i18n.t(
              "filesPage.error.folderDetachFailed",
              "Folder was deleted, but some files couldn't be detached locally. Refresh to fix.",
            ),
          );
        }
      }
      return removed;
    },
    [
      bumpFolderRevision,
      clearFolderForFiles,
      currentFolderId,
      folders,
      handleStaleFolder,
      requireKind,
    ],
  );

  const mountLocalFolder = useCallback(
    async (directory: string, name: string): Promise<FolderRecord> => {
      const record = await localFolderStorage.mountDirectory(directory, name);
      if (mountedRef.current) {
        setError(null);
        
        setFolders((prev) =>
          prev.some((f) => f.id === record.id) ? prev : [...prev, record],
        );
      }
      bumpFolderRevision();
      return record;
    },
    [bumpFolderRevision],
  );

  const registerDiskSubfolders = useCallback(
    (parentId: FolderId, records: FolderRecord[]) => {
      setDiskSubfolders((prev) => {
        const before = prev.get(parentId) ?? [];
        const same =
          before.length === records.length &&
          before.every(
            (f, i) => f.id === records[i]?.id && f.name === records[i]?.name,
          );
        if (same) return prev;
        const next = new Map(prev);
        next.set(parentId, records);
        return next;
      });
    },
    [],
  );

  const resolveDiskFolder = useCallback(
    (id: FolderId): boolean => {
      const path = diskFolderPath(id);
      if (path === null) return false;
      const pathKey = directoryKey(path);
      
      let mount: FolderRecord | null = null;
      let mountKeyLength = -1;
      for (const folder of storedFolders) {
        if (folderKind(folder) !== "local" || !folder.directory) continue;
        const key = directoryKey(folder.directory);
        const prefix = key.endsWith("/") ? key : `${key}/`;
        if (pathKey.startsWith(prefix) && key.length > mountKeyLength) {
          mount = folder;
          mountKeyLength = key.length;
        }
      }
      if (!mount?.directory) return false;

      const sep = path.includes("\\") ? "\\" : "/";
      const mountDir = mount.directory.replace(/[\\/]+$/, "");
      const rest = path
        .slice(mountDir.length)
        .split(/[\\/]+/)
        .filter(Boolean);
      const additions: Array<[FolderId, FolderRecord]> = [];
      let parentId: FolderId = mount.id;
      let current = mountDir;
      for (const segment of rest) {
        current = `${current}${sep}${segment}`;
        const record = diskSubfolderRecord(current, segment, parentId);
        additions.push([parentId, record]);
        parentId = record.id;
      }

      if (parentId !== id) return false;
      setDiskSubfolders((prev) => {
        let next: typeof prev | null = null;
        for (const [parent, record] of additions) {
          const siblings = (next ?? prev).get(parent) ?? [];
          if (siblings.some((f) => f.id === record.id)) continue;
          next = next ?? new Map(prev);
          next.set(parent, [...siblings, record]);
        }

        return next ?? prev;
      });
      return true;
    },
    [storedFolders],
  );

  const value = useMemo<FolderContextValue>(
    () => ({
      folders,
      foldersById,
      tree,
      loading,
      error,
      setError,
      serverReachable,
      currentFolderId,
      setCurrentFolderId,
      breadcrumbs,
      refresh,
      pullFromServer,
      createFolder,
      mountLocalFolder,
      registerDiskSubfolders,
      resolveDiskFolder,
      renameFolder,
      moveFolder,
      updateFolderAppearance,
      deleteFolder,
      getChildFolderIds,
      isDescendant,
    }),
    [
      folders,
      foldersById,
      tree,
      loading,
      error,
      serverReachable,
      currentFolderId,
      breadcrumbs,
      refresh,
      pullFromServer,
      createFolder,
      mountLocalFolder,
      registerDiskSubfolders,
      resolveDiskFolder,
      renameFolder,
      moveFolder,
      updateFolderAppearance,
      deleteFolder,
      getChildFolderIds,
      isDescendant,
    ],
  );

  return (
    <FolderContext.Provider value={value}>{children}</FolderContext.Provider>
  );
}

export function useFolders(): FolderContextValue {
  const ctx = useContext(FolderContext);
  if (!ctx) {
    throw new Error("useFolders must be used within a FolderProvider");
  }
  return ctx;
}

export function useOptionalFolders(): FolderContextValue | null {
  return useContext(FolderContext);
}
