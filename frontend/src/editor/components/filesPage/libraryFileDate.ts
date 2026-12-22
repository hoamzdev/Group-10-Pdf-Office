import type { FilesPageTab } from "@editor/contexts/FilesPageContext";
import type { HVHFileStub } from "@editor/types/fileContext";

export function libraryFileDate(
  file: Pick<HVHFileStub, "createdAt" | "lastModified">,
  tab?: FilesPageTab,
): number {
  return (tab === "recent" ? file.createdAt : file.lastModified) ?? 0;
}
