

export interface SaveResult {
  success: boolean;
  error?: string;
}

export interface MultiFileSaveResult {
  success: boolean;
  savedCount: number;
  cancelledByUser?: boolean;
  error?: string;
}

export async function saveToLocalPath(
  _data: Blob | File,
  _filePath: string,
): Promise<SaveResult> {
  return { success: false, error: "Local file save not available in web mode" };
}

export async function showSaveDialog(
  _defaultFilename: string,
  _defaultDirectory?: string,
): Promise<string | null> {
  return null;
}

export async function saveMultipleFilesWithPrompt(
  _files: (Blob | File)[],
  _defaultDirectory?: string,
): Promise<MultiFileSaveResult> {
  return {
    success: false,
    savedCount: 0,
    error: "Multi-file save not available in web mode",
  };
}
