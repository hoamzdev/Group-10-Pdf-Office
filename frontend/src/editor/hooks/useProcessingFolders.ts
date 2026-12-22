import type { FolderRecord } from "@editor/types/folder";

export interface ProcessingFolderState {
  
  id: string;
  enabled: boolean;
  
  outputDirectory?: string;
}

export interface ProcessingRunInfo {
  runId: string;
  
  fileName: string | null;
  currentStep: number;
  stepCount: number;
}

export interface ProcessingRecordSummary {
  id: string;
  enabled: boolean;
  steps: {
    operation: string;
    parameters: Record<string, unknown>;
    assets?: Record<string, unknown>;
  }[];
}

export interface MountedFileState {
  name: string;
  state: "done" | "processing" | "failed" | "waiting";
  hasOriginal?: boolean;
}

export interface ProcessingFoldersApi {
  
  loading: boolean;
  loadError: string | null;
  
  stateFor: (folder: FolderRecord) => ProcessingFolderState | undefined;
  recordFor: (folder: FolderRecord) => ProcessingRecordSummary | undefined;
  
  enabledFolderIds: ReadonlySet<string>;
  anyEnabled: boolean;
  
  listActiveRuns: (recordId: string) => Promise<ProcessingRunInfo[]>;
  listFiles: (recordId: string) => Promise<MountedFileState[]>;
  
  retryFile: (recordId: string, name: string) => Promise<void>;
  
  revertFile: (recordId: string, name: string) => Promise<void>;
  
  revertAll: (
    folder: FolderRecord,
  ) => Promise<{ restored: number; skipped: number } | undefined>;
  
  enable: (folder: FolderRecord) => Promise<void>;
  
  disable: (folder: FolderRecord) => Promise<void>;
  
  remove: (folder: FolderRecord) => Promise<void>;
  sweep: (folder: FolderRecord) => Promise<void>;
  
  refresh: () => Promise<void>;
}

const EMPTY_IDS: ReadonlySet<string> = new Set();

const INERT: ProcessingFoldersApi = {
  loading: false,
  loadError: null,
  stateFor: () => undefined,
  recordFor: () => undefined,
  enabledFolderIds: EMPTY_IDS,
  anyEnabled: false,
  listActiveRuns: async () => [],
  listFiles: async () => [],
  retryFile: async () => {},
  revertFile: async () => {},
  revertAll: async () => undefined,
  enable: async () => {},
  disable: async () => {},
  remove: async () => {},
  sweep: async () => {},
  refresh: async () => {},
};

export function useProcessingFolders(): ProcessingFoldersApi {
  return INERT;
}
