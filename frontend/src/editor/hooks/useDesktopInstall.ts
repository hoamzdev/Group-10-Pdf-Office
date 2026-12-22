import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  DesktopInstallState,
  DesktopInstallProgress,
  DesktopInstallActions,
} from "@editor/components/shared/UpdateModal";
import {
  desktopUpdateService,
  type CanInstallResult,
} from "@editor/services/desktopUpdateService";

export function useDesktopInstall() {
  const [state, setState] = useState<DesktopInstallState>("idle");
  const [progress, setProgress] = useState<DesktopInstallProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tauriInstallReady, setTauriInstallReady] = useState(false);
  
  const [canInstall, setCanInstall] = useState<CanInstallResult | null>(null);

  useEffect(() => {
    let unlisten: UnlistenFn | undefined;
    listen<void>("update-ready-to-restart", () => {
      setState("ready-to-restart");
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  const checkTauriUpdate = useCallback(async (): Promise<boolean> => {
    try {
      const result = await invoke<{ version: string } | null>(
        "check_for_update",
      );
      const ready = !!result;
      setTauriInstallReady(ready);
      if (result) {
        const ci = await desktopUpdateService.canInstallUpdates();
        setCanInstall(ci);
      } else {
        setCanInstall(null);
      }
      return ready;
    } catch {
      setTauriInstallReady(false);
      setCanInstall(null);
      return false;
    }
  }, []);

  const startInstall: DesktopInstallActions["startInstall"] =
    useCallback(async () => {
      setState("downloading");
      setProgress(null);
      setErrorMessage(null);

      let progressUnlisten: UnlistenFn | undefined;
      let finishUnlisten: UnlistenFn | undefined;

      try {
        progressUnlisten = await listen<DesktopInstallProgress>(
          "update-download-progress",
          (event) => {
            setProgress(event.payload);
            if (event.payload.percent >= 100) setState("installing");
          },
        );
        finishUnlisten = await listen<void>("update-download-finished", () => {
          setState("installing");
        });
        await invoke<void>("download_and_install_update");
        return true;
      } catch (err) {
        console.error("[useDesktopInstall] Install failed:", err);
        setErrorMessage(err instanceof Error ? err.message : String(err));
        setState("error");
        return false;
      } finally {
        progressUnlisten?.();
        finishUnlisten?.();
      }
    }, []);

  const restartApp: DesktopInstallActions["restartApp"] =
    useCallback(async () => {
      await invoke<void>("restart_app");
    }, []);

  return {
    state,
    progress,
    errorMessage,
    tauriInstallReady,
    canInstall,
    checkTauriUpdate,
    actions: { startInstall, restartApp },
  };
}
