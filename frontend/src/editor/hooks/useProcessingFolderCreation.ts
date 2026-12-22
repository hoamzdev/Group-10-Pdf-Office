import type { ReactNode } from "react";

export const canCreateProcessingFolders = false;

export interface ProcessingFolderCreation {
  
  open?: () => void;
  dialog: ReactNode;
}

export function useProcessingFolderCreation(): ProcessingFolderCreation {
  return { dialog: null };
}
