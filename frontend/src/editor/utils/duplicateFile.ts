import type { HVHFile, HVHFileStub } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";
import { fileStorage } from "@editor/services/fileStorage";
import { splitFileName } from "@editor/utils/fileUtils";

type AddFilesFn = (
  files: File[],
  options: {
    selectFiles?: boolean;
    skipWorkspaceDispatch?: boolean;
    autoUnzip?: boolean;
    skipUploadTracking?: boolean;
  },
) => Promise<HVHFile[]>;

export function copyNameFor(name: string, taken: Iterable<string>): string {
  const [base, extension] = splitFileName(name);
  const used = new Set(taken);
  let candidate = `${base} (copy)${extension}`;
  for (let n = 2; used.has(candidate); n++) {
    candidate = `${base} (copy ${n})${extension}`;
  }
  return candidate;
}

export async function duplicateStoredFile(
  stub: HVHFileStub,
  existingNames: Iterable<string>,
  addFiles: AddFilesFn,
): Promise<FileId | null> {
  const source = await fileStorage.getHVHFile(stub.id);
  if (!source) return null;

  const [copy] = await addFiles(
    [
      new File([source], copyNameFor(stub.name, existingNames), {
        type: source.type,
      }),
    ],
    {
      selectFiles: false,
      skipWorkspaceDispatch: true,

      autoUnzip: false,
      
      skipUploadTracking: true,
    },
  );
  if (!copy) return null;

  const inherited: Parameters<typeof fileStorage.updateFileMetadata>[1] = {};
  if (stub.classificationLabels) {
    inherited.classificationLabels = stub.classificationLabels;
  }

  if (stub.folderId) {
    inherited.folderId = stub.folderId;
  }

  if (stub.thumbnailUrl && !stub.thumbnailUrl.startsWith("blob:")) {
    inherited.thumbnail = stub.thumbnailUrl;
    inherited.thumbnailStoredAt = Date.now();
  }
  if (Object.keys(inherited).length > 0) {
    await fileStorage.updateFileMetadata(copy.fileId, inherited);
  }
  return copy.fileId;
}
