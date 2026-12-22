import { fileStorage } from "@editor/services/fileStorage";
import type { FileId } from "@editor/types/file";
import type { HVHFileStub } from "@editor/types/fileContext";

export async function renameStoredFile(
  stub: Pick<HVHFileStub, "id" | "size" | "lastModified">,
  name: string,
  updateStub: (id: FileId, updates: Partial<HVHFileStub>) => void,
): Promise<boolean> {

  const quickKey = `${name}|${stub.size}|${stub.lastModified}`;
  const saved = await fileStorage.updateFileMetadata(stub.id, {
    name,
    quickKey,
  });
  if (saved) updateStub(stub.id, { name, quickKey });
  return saved;
}
