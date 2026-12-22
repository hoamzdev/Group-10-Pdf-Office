import type { HVHFileStub } from "@editor/types/fileContext";

export function registerPolicyFileUsage(
  _files: HVHFileStub[],
): () => void {
  return () => {};
}

export function isFileBlocked(_fileId: string): boolean {
  return false;
}

export function isEditorPolicyBlocked(): boolean {
  return false;
}

export function policySourceIds(
  file: Pick<HVHFileStub, "id" | "parentFileId" | "sourceFileIds">,
): string[] {
  return [
    file.id,
    ...(file.sourceFileIds ?? []),
    ...(file.parentFileId ? [file.parentFileId] : []),
  ];
}
