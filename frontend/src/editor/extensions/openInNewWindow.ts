import { HVHFileStub } from "@editor/types/fileContext";
import { fileOpenService } from "@editor/services/fileOpenService";
import { useMultiWindowSupported } from "@editor/hooks/useMultiWindowSupported";
import type { OpenInNewWindowApi } from "@editor/extensions/openInNewWindow.core";

export function useOpenInNewWindow(): OpenInNewWindowApi {
  const supported = useMultiWindowSupported();

  return {
    canOpenInNewWindow: (file: HVHFileStub) =>
      supported && Boolean(file.id),
    openInNewWindow: (file: HVHFileStub) => {
      if (file.id) {
        fileOpenService.openFilesInNewWindow([file.id]);
      }
    },
  };
}
