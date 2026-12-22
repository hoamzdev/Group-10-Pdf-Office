

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FileStoreContext,
  type FileStateStore,
} from "@editor/contexts/file/contexts";
import { useFileActions } from "@editor/contexts/FileContext";
import {
  useNavigationActions,
  useNavigationState,
} from "@editor/contexts/NavigationContext";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useLocation } from "react-router-dom";
import { isAuthRoute } from "@editor/constants/routes";
import { fileStorage } from "@editor/services/fileStorage";
import { alert } from "@editor/components/toast";
import { WORKBENCH_SESSION_RESTORE } from "@editor/constants/featureFlags";
import { launchFilesPending } from "@editor/services/launchFiles";
import {
  beginRestoredView,
  clearWorkbenchSession,
  fingerprintOwner,
  resumeWorkbenchSession,
  endRestoredView,
  isSeedableView,
  originalIdOf,
  readWorkbenchSession,
  writeWorkbenchSession,
} from "@editor/services/workbenchSession";
import type { WorkbenchType } from "@editor/types/workbench";
import type { HVHFileStub } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";

const WRITE_DEBOUNCE_MS = 300;

function leafByOriginalId(
  leaves: HVHFileStub[],
): Map<string, HVHFileStub> {
  const map = new Map<string, HVHFileStub>();
  for (const leaf of leaves) {
    const key = originalIdOf(leaf);
    const current = map.get(key);
    if (!current || (leaf.versionNumber ?? 1) > (current.versionNumber ?? 1)) {
      map.set(key, leaf);
    }
  }
  return map;
}

async function currentLeaves(
  originalIds: string[],
): Promise<Map<string, HVHFileStub>> {
  const direct = await Promise.all(
    originalIds.map((id) => fileStorage.getHVHFileStub(id as FileId)),
  );
  if (direct.every((stub) => stub && stub.isLeaf !== false)) {
    return new Map(originalIds.map((id, i) => [id, direct[i]!]));
  }
  return leafByOriginalId(await fileStorage.getLeafHVHFileStubs());
}

const SETTLE_TIMEOUT_MS = 5000;

const RELEASE_GRACE_MS = 250;

function reopenView(
  store: FileStateStore,
  reopen: (view: WorkbenchType) => void,
  {
    view,
    fileCount,
    token,
  }: { view: WorkbenchType; fileCount: number; token: number },
): void {
  reopen(view);
  const loaded = () =>
    store.selectors.getFiles(store.getState().files.ids).length;

  const release = () =>
    setTimeout(() => endRestoredView(token), RELEASE_GRACE_MS);
  if (loaded() >= fileCount) {
    release();
    return;
  }

  let timer: ReturnType<typeof setTimeout>;
  const stop = () => {
    clearTimeout(timer);
    unsubscribe();
    release();
  };
  const waitForNext = () => {
    clearTimeout(timer);
    timer = setTimeout(stop, SETTLE_TIMEOUT_MS);
  };

  let seen = loaded();
  const unsubscribe = store.subscribe(() => {
    const now = loaded();
    if (now >= fileCount) return stop();
    
    if (now > seen) {
      seen = now;
      waitForNext();
    }
  });
  waitForNext();
}

export function WorkbenchSessionPersistence() {
  const store = useContext(FileStoreContext);
  const { actions } = useFileActions();
  const { workbench } = useNavigationState();
  const { actions: navigationActions } = useNavigationActions();
  const { activeFileId, setActiveFileId } = useViewer();
  const user = null as { id?: string } | null;
  const authLoading = false;

  const { pathname } = useLocation();
  const onAuthRoute = isAuthRoute(pathname);

  const pathOwnsView = pathname.startsWith("/files");
  const userId = user?.id != null ? String(user.id) : null;

  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    if (userId == null) {
      setOwner(null);
      return;
    }
    let cancelled = false;
    void fingerprintOwner(userId).then((fingerprint) => {
      if (!cancelled) setOwner(fingerprint);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const { t } = useTranslation();
  
  const [saved] = useState(readWorkbenchSession);
  const restoreStarted = useRef(false);
  
  const restoreSettled = useRef(false);
  
  const awaitingLaunchedFile = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.workbenchRestore = String(
      WORKBENCH_SESSION_RESTORE,
    );
  }, []);

  const write = useCallback(() => {
    if (!store || !restoreSettled.current) return;
    
    if (userId != null && owner == null) return;
    const state = store.getState();
    if (awaitingLaunchedFile.current && state.files.ids.length === 0) return;
    awaitingLaunchedFile.current = false;
    const toOriginal = (id: FileId): string | null => {
      const stub = state.files.byId[id];
      return stub ? originalIdOf(stub) : null;
    };
    const isPresent = (id: string | null): id is string => id !== null;
    writeWorkbenchSession({
      fileIds: state.files.ids.map(toOriginal).filter(isPresent),
      selectedFileIds: state.ui.selectedFileIds
        .map(toOriginal)
        .filter(isPresent),
      workbench,
      userId: owner,
      activeFileId: activeFileId
        ? (toOriginal(activeFileId as FileId) ?? undefined)
        : undefined,
    });
  }, [store, workbench, activeFileId, userId, owner]);

  const writeRef = useRef(write);
  writeRef.current = write;

  useEffect(() => {
    if (!store || onAuthRoute) return;
    
    resumeWorkbenchSession();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = store.subscribe(() => {
      if (store.getState().files.ids.length > 0)
        awaitingLaunchedFile.current = false;
      clearTimeout(timer);
      timer = setTimeout(() => writeRef.current(), WRITE_DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      
      writeRef.current();
      unsubscribe();
    };
  }, [store, onAuthRoute]);

  useEffect(() => write(), [write]);

  useEffect(() => {
    if (restoreStarted.current) return;
    if (onAuthRoute) return;
    
    if (authLoading) return;
    restoreStarted.current = true;

    const nothingToDo =
      !WORKBENCH_SESSION_RESTORE ||
      !store ||
      !saved ||
      saved.fileIds.length === 0;
    if (nothingToDo) {
      restoreSettled.current = true;
      return;
    }

    void (async () => {

      const currentOwner =
        userId == null ? null : await fingerprintOwner(userId);
      if ((saved.userId ?? null) !== currentOwner) {
        clearWorkbenchSession();
        restoreSettled.current = true;
        return;
      }
      const pending = await launchFilesPending();
      awaitingLaunchedFile.current =
        pending && store.getState().files.ids.length === 0;

      let held: number | null = null;
      try {
        
        const leaves = await currentLeaves(saved.fileIds);
        const stubs = saved.fileIds
          .map((id) => leaves.get(id))
          .filter((stub): stub is HVHFileStub => stub !== undefined);
        const openOriginalIds = new Set(
          Object.values(store.getState().files.byId).map(originalIdOf),
        );
        const toRestore = stubs.filter(
          (stub) => !openOriginalIds.has(originalIdOf(stub)),
        );

        if (toRestore.length > 0) {
          const canRestorePresentation =
            !(await launchFilesPending()) &&
            store.getState().files.ids.length === 0;
          const view =
            canRestorePresentation &&
            !pathOwnsView &&
            isSeedableView(saved.workbench)
              ? saved.workbench
              : null;
          if (view) held = beginRestoredView();

          await actions.addHVHFileStubs(toRestore);
          const restoredIds = new Set(toRestore.map((stub) => stub.id));

          if (
            canRestorePresentation &&
            !(await launchFilesPending()) &&
            store.getState().files.ids.every((id) => restoredIds.has(id))
          ) {
            const selected = saved.selectedFileIds
              .map((id) => leaves.get(id)?.id)
              .filter((id): id is FileId => id !== undefined);
            if (selected.length > 0) actions.setSelectedFiles(selected);
            
            const active = saved.activeFileId
              ? leaves.get(saved.activeFileId)?.id
              : undefined;
            if (active) setActiveFileId(active);
            if (view && held !== null) {
              reopenView(store, navigationActions.restoreWorkbench, {
                view,
                fileCount: toRestore.length,
                token: held,
              });
              held = null; 
            }
          }
        }

        const missing = saved.fileIds.length - stubs.length;
        if (missing > 0) {
          alert({
            alertType: "warning",
            title:
              stubs.length === 0
                ? t(
                    "workbench.sessionRestore.none",
                    "Your previous files are no longer stored on this device.",
                  )
                : t(
                    "workbench.sessionRestore.partial",
                    "Restored {{restored}} of {{total}} files. The rest are no longer stored on this device.",
                    { restored: stubs.length, total: saved.fileIds.length },
                  ),
          });
        }
      } finally {
        if (held !== null) endRestoredView(held);
        
        restoreSettled.current = true;
      }
    })();
  }, [
    saved,
    store,
    actions,
    navigationActions,
    setActiveFileId,
    t,
    authLoading,
    userId,
    onAuthRoute,
    pathOwnsView,
  ]);

  return null;
}
