import { HVHFileStub } from "@editor/types/fileContext";
import { fileStorage } from "@editor/services/fileStorage";
import { zipFileService } from "@editor/services/zipFileService";
import { downloadFile } from "@editor/services/downloadService";
import { downloadFileWithPolicy } from "@editor/services/exportWithPolicy";
import { enforceExportPolicies } from "@editor/services/policyExport";

export function downloadBlob(blob: Blob, filename: string): void {
  void downloadFile({ data: blob, filename });
}

export async function downloadFileFromStorage(
  file: HVHFileStub,
): Promise<void> {
  const lookupKey = file.id;
  const hvhFile = await fileStorage.getHVHFile(lookupKey);

  if (!hvhFile) {
    throw new Error(`File "${file.name}" not found in storage`);
  }

  await downloadFileWithPolicy({
    data: hvhFile,
    filename: hvhFile.name,
    localPath: file.localFilePath,
    fileId: file.id,
  });
}

export async function downloadMultipleFiles(
  files: HVHFileStub[],
): Promise<void> {
  for (const file of files) {
    await downloadFileFromStorage(file);
  }
}

export async function downloadFilesAsZip(
  files: HVHFileStub[],
  zipFilename?: string,
): Promise<void> {
  if (files.length === 0) {
    throw new Error("No files provided for ZIP download");
  }

  const filesToZip: File[] = [];
  const fileIds: (string | undefined)[] = [];
  for (const fileWithUrl of files) {
    const hvhFile = await fileStorage.getHVHFile(fileWithUrl.id);
    if (hvhFile) {
      filesToZip.push(hvhFile);
      fileIds.push(fileWithUrl.id);
    }
  }

  if (filesToZip.length === 0) {
    throw new Error("No valid files found in storage for ZIP download");
  }

  const enforced = await enforceExportPolicies(filesToZip, fileIds);

  const finalZipFilename =
    zipFilename ||
    `files-${new Date().toISOString().slice(0, 19).replace(/[:-]/g, "")}.zip`;

  const { zipFile } = await zipFileService.createZipFromFiles(
    enforced,
    finalZipFilename,
  );
  await downloadFile({ data: zipFile, filename: finalZipFilename });
}

export async function downloadFiles(
  files: HVHFileStub[],
  options: {
    forceZip?: boolean;
    zipFilename?: string;
    multipleAsIndividual?: boolean;
  } = {},
): Promise<void> {
  if (files.length === 0) {
    throw new Error("No files provided for download");
  }

  if (files.length === 1 && !options.forceZip) {
    
    await downloadFileFromStorage(files[0]);
  } else if (options.multipleAsIndividual) {
    
    await downloadMultipleFiles(files);
  } else {
    
    await downloadFilesAsZip(files, options.zipFilename);
  }
}

export function downloadFileObject(file: File, filename?: string): void {
  void downloadFileWithPolicy({ data: file, filename: filename || file.name });
}

export function downloadTextAsFile(
  content: string,
  filename: string,
  mimeType: string = "text/plain",
): void {
  const blob = new Blob([content], { type: mimeType });
  void downloadFile({ data: blob, filename });
}

export function downloadJsonAsFile(data: unknown, filename: string): void {
  const content = JSON.stringify(data, null, 2);
  downloadTextAsFile(content, filename, "application/json");
}
