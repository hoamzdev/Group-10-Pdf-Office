import { useEffect, useState } from "react";
import { getDesktopOs, DesktopOs } from "@editor/services/platformService";

export function useMultiWindowSupported(): boolean {
  const [os, setOs] = useState<DesktopOs | null>(null);

  useEffect(() => {
    getDesktopOs()
      .then(setOs)
      .catch(() => setOs(DesktopOs.Unknown));
  }, []);

  return os === DesktopOs.Windows || os === DesktopOs.Mac;
}
