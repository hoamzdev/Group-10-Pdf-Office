import { useCallback, useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { updateService, UpdateSummary } from "@editor/services/updateService";
import { useDesktopInstall } from "@editor/hooks/useDesktopInstall";
import {
  desktopUpdateService,
  type CanInstallResult,
} from "@editor/services/desktopUpdateService";

const SNOOZE_KEY = "hvh-pdf-updater:snoozedUntil";
const STARTUP_DELAY_MS = 15_000;

const AUTO_FAILURE_KEY = "hvh-pdf-updater:autoFailedAt";
const AUTO_FAILURE_BACKOFF_MS = 6 * 60 * 60 * 1000;

export function useDesktopUpdatePopup() {
  const [showModal, setShowModal] = useState(false);
  const [currentVersion, setCurrentVersion] = useState("");
  const [updateSummary, setUpdateSummary] = useState<UpdateSummary | null>(
    null,
  );

  const [canInstall, setCanInstall] = useState<CanInstallResult | null>(null);
  const install = useDesktopInstall();
  const hasChecked = useRef(false);

  const installRef = useRef(install);
  installRef.current = install;

  useEffect(() => {
    if (hasChecked.current) return;
    hasChecked.current = true;

    const timer = setTimeout(async () => {
      
      let mode: Awaited<ReturnType<typeof desktopUpdateService.getUpdateMode>> =
        "prompt";
      try {
        mode = await desktopUpdateService.getUpdateMode();
      } catch {
        /* fall through with default */
      }

      if (mode === "disabled") {
        
        return;
      }

      if (mode === "prompt") {
        const snoozedUntil = localStorage.getItem(SNOOZE_KEY);
        if (snoozedUntil && Date.now() < parseInt(snoozedUntil, 10)) return;
      }

      try {
        const version = await getVersion();
        setCurrentVersion(version);

        const platform = navigator.platform?.toLowerCase() ?? "";
        const machineType = platform.includes("mac")
          ? "Client-mac"
          : platform.includes("linux")
            ? "Client-unix"
            : "Client-win";
        const machineInfo = {
          machineType,
          activeSecurity: false,
          licenseType: "NORMAL",
        };
        const summary = await updateService.getUpdateSummary(
          version,
          machineInfo,
        );
        if (
          !summary?.latest_version ||
          updateService.compareVersions(summary.latest_version, version) <= 0
        )
          return;

        const tauriReady = await installRef.current.checkTauriUpdate();

        if (mode === "auto") {

          if (!tauriReady) {
            console.warn(
              "[DesktopUpdatePopup] auto-update skipped: tauri updater not available (pubkey/endpoint/signature issue?)",
            );
            return;
          }

          const failedAt = localStorage.getItem(AUTO_FAILURE_KEY);
          if (
            failedAt &&
            Date.now() - parseInt(failedAt, 10) < AUTO_FAILURE_BACKOFF_MS
          ) {
            console.warn(
              "[DesktopUpdatePopup] auto-update skipped: recent failure within backoff window",
            );
            return;
          }

          const ci: CanInstallResult =
            await desktopUpdateService.canInstallUpdates();
          if (!ci.canInstall) {
            console.warn(
              "[DesktopUpdatePopup] auto-update silently skipped: install dir not writable",
            );
            return;
          }

          let installed = false;
          try {
            installed = await installRef.current.actions.startInstall();
          } catch (err) {
            console.error("[DesktopUpdatePopup] auto-update failed:", err);
          }
          if (installed) {
            localStorage.removeItem(AUTO_FAILURE_KEY);
            try {
              await installRef.current.actions.restartApp();
            } catch (err) {
              console.error(
                "[DesktopUpdatePopup] restart after auto-update failed:",
                err,
              );
            }
          } else {
            localStorage.setItem(AUTO_FAILURE_KEY, String(Date.now()));
          }
          return;
        }

        const ci: CanInstallResult =
          await desktopUpdateService.canInstallUpdates();
        setUpdateSummary(summary);
        setCanInstall(ci);
        setShowModal(true);
      } catch (err) {
        console.error("[DesktopUpdatePopup] Startup check failed:", err);
      }
    }, STARTUP_DELAY_MS);

    return () => clearTimeout(timer);
  }, []);

  const dismissModal = useCallback(() => setShowModal(false), []);
  const remindLater = useCallback(() => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    setShowModal(false);
  }, []);

  return {
    state: {
      showModal,
      currentVersion,
      updateSummary,
      ...install,

      canInstall,
    },
    actions: { dismissModal, remindLater, ...install.actions },
  };
}
