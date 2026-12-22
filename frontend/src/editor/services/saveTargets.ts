import type { IconName } from "@editor/ui/Icon";
import type { FileId } from "@editor/types/file";
import type { HVHFileStub } from "@editor/types/fileContext";

export type SaveOutcome = "saved" | "cancelled" | "failed";

export interface SaveMenuItem {
  key: string;
  label: string;
  description?: string;
  icon: IconName;
  onClick: () => void;
}

export interface SaveTarget {
  id: string;
  handles: (stub: HVHFileStub) => boolean;
  
  isUnsaved: (stub: HVHFileStub) => boolean;
  
  saveLabel: (stub: HVHFileStub) => string;
  
  saveAllLabel: () => string;
  statusLabel: (unsaved: boolean) => string;
  icon: IconName;
  
  save: (
    stub: HVHFileStub,
    file: File,
  ) => Promise<SaveOutcome | "fallback">;
  
  menuItems?: (
    stub: HVHFileStub,
    file: () => Promise<File | undefined>,
  ) => SaveMenuItem[];
  
  saving?: FileId | null;
}

export function sharedSaveTarget(
  stubs: HVHFileStub[],
  targetFor: (stub: HVHFileStub) => SaveTarget | undefined,
): SaveTarget | undefined {
  const first = stubs.length > 0 ? targetFor(stubs[0]) : undefined;
  return first && stubs.every((stub) => targetFor(stub) === first)
    ? first
    : undefined;
}

export function saveTargetLabel(
  target: SaveTarget,
  stubs: HVHFileStub[],
): string {
  return stubs.length > 1 ? target.saveAllLabel() : target.saveLabel(stubs[0]);
}
