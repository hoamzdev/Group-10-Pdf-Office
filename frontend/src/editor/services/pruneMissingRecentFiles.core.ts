import { HVHFileStub, FileId } from "@editor/types/fileContext";

export interface DetachedOpenFile {
  id: FileId;
  name: string;
  
  path: string;
}

export interface PruneOptions {
  
  openFileIds?: ReadonlySet<FileId>;
  
  onOpenFilesDetached?: (files: DetachedOpenFile[]) => void;
}

export async function pruneMissingRecentFiles(
  stubs: HVHFileStub[],
  _options: PruneOptions = {},
): Promise<HVHFileStub[]> {
  return stubs;
}
