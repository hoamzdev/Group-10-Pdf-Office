import { useCallback, useRef } from "react";
import { useFileSelector } from "@editor/contexts/FileContext";
import type {
  FileId,
  HVHFile,
  HVHFileStub,
} from "@editor/types/fileContext";

export interface UnreducedOutputs {
  unreduced: number;
  total: number;
}

export function countUnreducedOutputs(
  inputSizes: ReadonlyMap<FileId, number>,
  outputs: ReadonlyArray<HVHFileStub | undefined>,
): UnreducedOutputs {
  let unreduced = 0;
  let total = 0;
  for (const output of outputs) {
    const inputSize = output?.parentFileId
      ? inputSizes.get(output.parentFileId)
      : undefined;
    if (output === undefined || inputSize === undefined) continue;
    total++;
    if (output.size >= inputSize) unreduced++;
  }
  return { unreduced, total };
}

export function useUnreducedOutputs(
  outputFileIds: readonly string[] | null | undefined,
) {
  const inputSizesRef = useRef<ReadonlyMap<FileId, number>>(new Map());

  const recordInputs = useCallback((files: readonly HVHFile[]) => {
    inputSizesRef.current = new Map(files.map((f) => [f.fileId, f.size]));
  }, []);

  const result = useFileSelector(
    (state) =>
      countUnreducedOutputs(
        inputSizesRef.current,
        (outputFileIds ?? []).map((id) => state.files.byId[id as FileId]),
      ),
    (a, b) => a.unreduced === b.unreduced && a.total === b.total,
  );

  return { ...result, recordInputs };
}
