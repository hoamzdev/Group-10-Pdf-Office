import { useEffect, useState } from "react";
import {
  connectionModeService,
  type ConnectionMode,
} from "@editor/services/connectionModeService";

export function useConnectionMode(): ConnectionMode | null {
  const [mode, setMode] = useState(() => connectionModeService.getCachedMode());

  useEffect(() => {
    let current = true;
    void connectionModeService.getCurrentMode().then((saved) => {
      if (current) setMode(saved);
    });
    const unsubscribe = connectionModeService.subscribeToModeChanges(
      (config) => {
        
        current = false;
        setMode(config.mode);
      },
    );
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);

  return mode;
}
