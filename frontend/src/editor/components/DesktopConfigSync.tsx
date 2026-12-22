import { useEffect, useRef } from "react";
import { useBackendHealth } from "@editor/hooks/useBackendHealth";
import { useAppConfig } from "@editor/contexts/AppConfigContext";

export function DesktopConfigSync() {
  const { status } = useBackendHealth();
  const { refetch } = useAppConfig();
  const previousStatus = useRef(status);

  useEffect(() => {
    if (status === "healthy" && previousStatus.current !== "healthy") {
      refetch();
    }
    previousStatus.current = status;
  }, [status, refetch]);

  return null;
}
