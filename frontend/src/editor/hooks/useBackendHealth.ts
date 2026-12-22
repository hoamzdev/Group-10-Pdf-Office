import { useEffect, useState, useCallback } from "react";
import { backendHealthMonitor } from "@editor/services/backendHealthMonitor";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { connectionModeService } from "@editor/services/connectionModeService";
import type { BackendHealthState } from "@editor/types/backendHealth";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";

export function useBackendHealth() {
  const localOnly = useLocalProcessingOnly();
  const [health, setHealth] = useState<BackendHealthState>(() =>
    backendHealthMonitor.getSnapshot(),
  );
  const [serverStatus, setServerStatus] = useState(
    () => selfHostedServerMonitor.getSnapshot().status,
  );
  const [localUrl, setLocalUrl] = useState<string | null>(() =>
    tauriBackendService.getBackendUrl(),
  );
  const [connectionMode, setConnectionMode] = useState<string | null>(() =>
    connectionModeService.getCachedMode(),
  );

  useEffect(() => {
    void connectionModeService.getCurrentMode().then(setConnectionMode);
    return connectionModeService.subscribeToModeChanges((config) =>
      setConnectionMode(config.mode),
    );
  }, []);

  useEffect(() => {
    return backendHealthMonitor.subscribe(setHealth);
  }, []);

  useEffect(() => {
    return selfHostedServerMonitor.subscribe((state) =>
      setServerStatus(state.status),
    );
  }, []);

  useEffect(() => {
    return tauriBackendService.subscribeToStatus(() => {
      setLocalUrl(tauriBackendService.getBackendUrl());
    });
  }, []);

  const checkHealth = useCallback(async () => {
    return backendHealthMonitor.checkNow();
  }, []);

  const isOnline =
    !localOnly && connectionMode === "selfhosted"
      ? serverStatus !== "offline" || !!localUrl
      : health.isOnline;

  return {
    ...health,
    isOnline,
    checkHealth,
  };
}
