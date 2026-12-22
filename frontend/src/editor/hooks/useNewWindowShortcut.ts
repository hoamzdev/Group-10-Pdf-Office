import { useEffect } from "react";
import { fileOpenService } from "@editor/services/fileOpenService";
import { useMultiWindowSupported } from "@editor/hooks/useMultiWindowSupported";

export function useNewWindowShortcut() {
  const supported = useMultiWindowSupported();

  useEffect(() => {
    if (!supported) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (
        modifier &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "n"
      ) {
        event.preventDefault();
        fileOpenService.openInNewWindow([]);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [supported]);
}
