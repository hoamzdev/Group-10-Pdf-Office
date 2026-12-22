import { useState, useEffect, useRef } from "react";
import { connectionModeService } from "@editor/services/connectionModeService";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import { endpointAvailabilityService } from "@editor/services/endpointAvailabilityService";

export function useSelfHostedToolAvailability(
  tools: Array<{ id: string; endpoints?: string[] }>,
): Set<string> {
  const [unavailableIds, setUnavailableIds] = useState<Set<string>>(new Set());
  
  const toolsRef = useRef(tools);
  toolsRef.current = tools;

  useEffect(() => {
    let cancelled = false;

    const computeUnavailableTools = async () => {
      const mode = await connectionModeService.getCurrentMode();
      if (mode !== "selfhosted") {
        setUnavailableIds(new Set());
        return;
      }

      const { status } = selfHostedServerMonitor.getSnapshot();
      if (status !== "offline") {
        
        if (!cancelled) setUnavailableIds(new Set());
        return;
      }

      const localUrl = tauriBackendService.getBackendUrl();
      if (!localUrl) {
        
        if (!cancelled) setUnavailableIds(new Set());
        return;
      }

      const unavailable = new Set<string>();
      await Promise.all(
        toolsRef.current.map(async (tool) => {
          const endpoints = tool.endpoints ?? [];
          if (endpoints.length === 0) return; 

          const locallySupported = await Promise.all(
            endpoints.map((ep) =>
              endpointAvailabilityService.isEndpointSupportedLocally(
                ep,
                localUrl,
              ),
            ),
          );

          if (!locallySupported.some(Boolean)) {
            unavailable.add(tool.id);
          }
        }),
      );

      if (!cancelled) setUnavailableIds(unavailable);
    };

    const unsubServer = selfHostedServerMonitor.subscribe(() => {
      void computeUnavailableTools();
    });

    const unsubBackend = tauriBackendService.subscribeToStatus(() => {
      void computeUnavailableTools();
    });

    void computeUnavailableTools();

    return () => {
      cancelled = true;
      unsubServer();
      unsubBackend();
    };
  }, []); 

  return unavailableIds;
}
