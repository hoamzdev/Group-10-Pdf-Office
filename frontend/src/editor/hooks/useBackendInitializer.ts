import { useEffect } from "react";
import { useBackendHealth } from "@editor/hooks/useBackendHealth";
import { useEndpointConfig } from "@editor/hooks/useEndpointConfig";
import { tauriBackendService } from "@editor/services/tauriBackendService";

export function useBackendInitializer(enabled = true) {
  const { status, checkHealth } = useBackendHealth();
  const { backendUrl } = useEndpointConfig();

  useEffect(() => {
    
    if (!enabled) {
      return;
    }

    if (tauriBackendService.isBackendRunning()) {
      void checkHealth();
      return;
    }

    const initializeBackend = async () => {
      try {
        await tauriBackendService.startBackend(backendUrl);

        setTimeout(() => {
          void checkHealth();
        }, 500);
      } catch (error) {
        console.error("[BackendInitializer] Failed to start backend:", error);
      }
    };

    if (status !== "healthy" && status !== "starting") {
      void initializeBackend();
    }
  }, [enabled, status, backendUrl, checkHealth]);
}
