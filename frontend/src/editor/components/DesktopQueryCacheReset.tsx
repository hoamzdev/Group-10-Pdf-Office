import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { connectionModeService } from "@editor/services/connectionModeService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";

export function DesktopQueryCacheReset() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const reset = () => {
      void queryClient.resetQueries();
    };
    const unsubscribeMode = connectionModeService.subscribeToModeChanges(() => {
      reset();
    });

    let wasOffline: boolean | null = null;
    const unsubscribeServer = selfHostedServerMonitor.subscribe(
      ({ status }) => {
        if (status !== "online" && status !== "offline") return;
        const isOffline = status === "offline";
        if (wasOffline !== null && wasOffline !== isOffline) reset();
        wasOffline = isOffline;
      },
    );

    return () => {
      unsubscribeMode();
      unsubscribeServer();
    };
  }, [queryClient]);

  return null;
}
