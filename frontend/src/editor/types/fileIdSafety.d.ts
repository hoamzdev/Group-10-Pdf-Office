

import { FileId, HVHFile } from "@editor/types/fileContext";

declare global {
  namespace FileIdSafety {
    
    type SafeFileIdFunction<T extends (...args: never[]) => unknown> =
      T extends (...args: infer P) => infer _R
        ? P extends readonly [string, ...unknown[]]
          ? never 
          : T
        : T;

    type HVHFileOnlyFunction<T extends (...args: never[]) => unknown> =
      T extends (...args: infer P) => infer _R
        ? P extends readonly [File, ...unknown[]]
          ? never 
          : T
        : T;

    type RequireHVHFile<T> = T extends File ? HVHFile : T;
  }

  interface Window {
    __FILE_ID_DEBUG?: boolean;
  }
}

declare module "../contexts/FileContext" {
  export interface StrictFileContextActions {
    pinFile: (file: HVHFile) => void; 
    unpinFile: (file: HVHFile) => void; 
    addFiles: (
      files: File[],
      options?: { insertAfterPageId?: string },
    ) => Promise<HVHFile[]>; 
    consumeFiles: (
      inputFileIds: FileId[],
      outputFiles: File[],
    ) => Promise<HVHFile[]>; 
  }

  export interface StrictFileContextSelectors {
    getFile: (id: FileId) => HVHFile | undefined; 
    getFiles: (ids?: FileId[]) => HVHFile[]; 
    isFilePinned: (file: HVHFile) => boolean; 
  }
}

export {};
