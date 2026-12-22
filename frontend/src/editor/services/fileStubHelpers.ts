import { HVHFile, HVHFileStub } from "@editor/types/fileContext";
import {
  createChildStub,
  generateProcessedFileMetadata,
} from "@editor/contexts/file/fileActions";
import { createHVHFile } from "@editor/types/fileContext";
import { ToolId } from "@editor/types/toolId";

export async function createHVHFilesAndStubs(
  files: File[],
  parentStub: HVHFileStub,
  toolId: ToolId,
  
  label?: string,
): Promise<{ hvhFiles: HVHFile[]; stubs: HVHFileStub[] }> {
  const hvhFiles: HVHFile[] = [];
  const stubs: HVHFileStub[] = [];

  for (const file of files) {
    const processedFileMetadata = await generateProcessedFileMetadata(file);
    const childStub = createChildStub(
      parentStub,
      { toolId, timestamp: Date.now(), ...(label ? { label } : {}) },
      file,
      processedFileMetadata?.thumbnailUrl,
      processedFileMetadata,
    );

    const hvhFile = createHVHFile(file, childStub.id);
    hvhFiles.push(hvhFile);
    stubs.push(childStub);
  }

  return { hvhFiles, stubs };
}
