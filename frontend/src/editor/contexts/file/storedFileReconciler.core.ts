import { FileId, HVHFileStub } from "@editor/types/fileContext";

export interface ReconcilePort {
  getStub(fileId: FileId): HVHFileStub | undefined;
  listStubs(): HVHFileStub[];
  
  putFile(fileId: FileId, file: File): void;
  updateStub(fileId: FileId, updates: Partial<HVHFileStub>): void;
  dropFile(fileId: FileId): void;
  
  reprocessFile(fileId: FileId): void;
}

export interface OpenDecision {
  
  file?: File;
  updates?: Partial<HVHFileStub>;
  
  drop?: boolean;
  
  contentReplaced?: boolean;
  
  afterPublish?: () => void;
}

export function persistedSourceFields(
  _updates: Partial<HVHFileStub>,
): Partial<HVHFileStub> | null {
  return null;
}

export function inheritedSourceLink(
  _sourceStub: HVHFileStub,
): Partial<HVHFileStub> {
  return {};
}

export async function sourceLinkForNewFile(
  _file: File,
): Promise<Partial<HVHFileStub>> {
  return {};
}

export async function reconcileBeforeOpen(
  _stub: HVHFileStub,
  _port: ReconcilePort,
): Promise<OpenDecision> {
  return {};
}

export async function reconcileOpenFiles(
  _locations: string[],
  _port: ReconcilePort,
): Promise<void> {}

export function noteFileSaved(
  _fileId: FileId,
  _updates: Partial<HVHFileStub>,
  _applyUpdates: (updates: Partial<HVHFileStub>) => void,
): void {}

export function forgetFile(_fileId: FileId): void {}
