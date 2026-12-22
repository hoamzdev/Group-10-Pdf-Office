import { HVHFileStub } from "@editor/types/fileContext";

export interface OpenInNewWindowApi {
  
  canOpenInNewWindow: (file: HVHFileStub) => boolean;
  
  openInNewWindow: (file: HVHFileStub) => void;
}

export function useOpenInNewWindow(): OpenInNewWindowApi {
  return {
    canOpenInNewWindow: () => false,
    openInNewWindow: () => {},
  };
}
