import { useFilesPage } from "@editor/contexts/FilesPageContext";
import type { FolderId } from "@editor/types/folder";

export function useOpenFolder(): (id: FolderId | null) => void {
  return useFilesPage().openFolder;
}
