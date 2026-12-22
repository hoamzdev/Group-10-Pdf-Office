import type { FileItemPolicyRef } from "@editor/components/shared/PolicyBadges";

export type LineageStub = {
  id: string;
  parentFileId?: string;
  sourceFileIds?: string[];
};

export function usePolicyFileBadges(
  _extraStubs?: ReadonlyArray<LineageStub>,
): Map<string, FileItemPolicyRef[]> {
  return new Map();
}

export function usePolicyFileProcessing(): Map<string, FileItemPolicyRef> {
  return new Map();
}
