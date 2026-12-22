

export interface FileWithPath {
  file: File;
  path: string;
  quickKey: string;
}

export interface FileDialogOptions {
  multiple?: boolean;
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
}

export const hasNativeFileDialog = false;

export async function openFileDialog(
  _options?: FileDialogOptions,
): Promise<FileWithPath[]> {
  
  return [];
}
