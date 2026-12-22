import { useEffect, useRef } from "react";
import { useAllFiles, useFileActions } from "@editor/contexts/FileContext";
import {
  onDiskFilesChanged,
  watchDiskPaths,
} from "@editor/services/desktopFileLink";

const SETTLE_MS = 400;

export function useDiskWatcher(): void {
  const { actions } = useFileActions();
  const { fileStubs } = useAllFiles();

  const paths = [
    ...new Set(
      fileStubs
        .map((stub) => stub.localFilePath)
        .filter((path): path is string => Boolean(path)),
    ),
  ].sort();

  const watchKey = JSON.stringify(paths);

  const pathsRef = useRef(paths);
  pathsRef.current = paths;

  useEffect(() => {
    void watchDiskPaths(pathsRef.current);
  }, [watchKey]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      timer = undefined;
      const changed = [...pending];
      pending.clear();
      if (changed.length > 0) void actions.reconcileOpenFiles(changed);
    };

    void onDiskFilesChanged((changed) => {
      for (const path of changed) pending.add(path);
      if (pending.size === 0) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, SETTLE_MS);
    }).then((off) => {
      
      if (disposed) off();
      else unlisten = off;
    });

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      unlisten?.();
    };
  }, [actions]);

  useEffect(() => {
    const recheck = () => {
      const linked = pathsRef.current;
      if (linked.length > 0) void actions.reconcileOpenFiles(linked);
    };
    window.addEventListener("focus", recheck);
    return () => window.removeEventListener("focus", recheck);
  }, [actions]);

  useEffect(() => () => void watchDiskPaths([]), []);
}
