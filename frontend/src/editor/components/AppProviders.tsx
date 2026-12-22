import { type ReactNode, useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AppProviders as CoreAppProviders } from "@editor/components/AppProviders.core";
import { DesktopConfigSync } from "@editor/components/DesktopConfigSync";
import { DesktopQueryCacheReset } from "@editor/components/DesktopQueryCacheReset";
import { SaveShortcutListener } from "@editor/components/SaveShortcutListener";
import { DiskConflictHost } from "@editor/components/shared/DiskConflictHost";
import { ToolActionsContext } from "@editor/contexts/ToolActionsContext";
import {
  connectionModeService,
  type ConnectionConfig,
} from "@editor/services/connectionModeService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import { useBackendInitializer } from "@editor/hooks/useBackendInitializer";
import { useDesktopUpdatePopup } from "@editor/hooks/useDesktopUpdatePopup";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import UpdateModal from "@editor/components/shared/UpdateModal";

function PublicServerConfigSync() {
  const { refetch } = useAppConfig();
  useEffect(() => {
    void refetch();
    return connectionModeService.subscribeToModeChanges(() => {
      void refetch();
    });
  }, [refetch]);
  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<ConnectionConfig | null>(null);
  const localOnly = useLocalProcessingOnly();
  const updatePopup = useDesktopUpdatePopup();
  useEffect(() => {
    let active = true;
    void connectionModeService
      .getCurrentConfig()
      .then((config) => {
        if (active) setConnection(config);
      })
      .catch(console.error)
      .finally(() => {
        if (isTauri())
          void getCurrentWindow()
            .show()
            .catch(() => {});
      });
    const unsubscribe =
      connectionModeService.subscribeToModeChanges(setConnection);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (connection?.mode === "selfhosted" && connection.server_config?.url)
      selfHostedServerMonitor.start(connection.server_config.url);
    else selfHostedServerMonitor.stop();
    return () => selfHostedServerMonitor.stop();
  }, [connection?.mode, connection?.server_config?.url]);
  useBackendInitializer(
    Boolean(connection && (connection.mode === "local" || localOnly)),
  );
  const { state: popupState, actions: popupActions } = updatePopup;
  const updatePopupModal = popupState.updateSummary && (
    <UpdateModal
      opened={popupState.showModal}
      onClose={popupActions.dismissModal}
      onRemindLater={popupActions.remindLater}
      currentVersion={popupState.currentVersion}
      updateSummary={popupState.updateSummary}
      machineInfo={{
        machineType: navigator.platform?.toLowerCase().includes("mac")
          ? "Client-mac"
          : navigator.platform?.toLowerCase().includes("linux")
            ? "Client-unix"
            : "Client-win",
        activeSecurity: false,
        licenseType: "NORMAL",
      }}
      desktopInstall={
        popupState.tauriInstallReady
          ? {
              state: popupState.state,
              progress: popupState.progress,
              errorMessage: popupState.errorMessage,
              canInstall: popupState.canInstall,
              actions: popupActions,
            }
          : undefined
      }
    />
  );
  return (
    <CoreAppProviders>
      <ToolActionsContext.Provider value={{}}>
        <DesktopQueryCacheReset />
        <PublicServerConfigSync />
        <DesktopConfigSync />
        <SaveShortcutListener />
        <DiskConflictHost />
        {children}
        {updatePopupModal}
      </ToolActionsContext.Provider>
    </CoreAppProviders>
  );
}
