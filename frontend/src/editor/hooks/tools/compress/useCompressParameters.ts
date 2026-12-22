import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";

export interface CompressParameters extends BaseParameters {
  compressionLevel: number;
  grayscale: boolean;
  lineArt: boolean;
  lineArtThreshold: number;
  lineArtEdgeLevel: 1 | 2 | 3;
  expectedSize: string;
  compressionMethod: "quality" | "filesize";
  fileSizeValue: string;
  fileSizeUnit: "KB" | "MB";
  linearize: boolean;
}

export const MIN_COMPRESSION_LEVEL = 1;
export const MAX_COMPRESSION_LEVEL = 9;

export const defaultParameters: CompressParameters = {
  compressionLevel: 5,
  grayscale: false,
  lineArt: false,
  lineArtThreshold: 50,
  lineArtEdgeLevel: 3,
  expectedSize: "",
  compressionMethod: "quality",
  fileSizeValue: "",
  fileSizeUnit: "MB",
  linearize: false,
};

export function usedStrongestCompression(params: CompressParameters): boolean {
  return (
    params.compressionMethod === "filesize" ||
    params.compressionLevel >= MAX_COMPRESSION_LEVEL
  );
}

export type CompressParametersHook = BaseParametersHook<CompressParameters>;

export function validateCompressParameters(
  params: CompressParameters,
): boolean {
  if (
    params.compressionLevel < MIN_COMPRESSION_LEVEL ||
    params.compressionLevel > MAX_COMPRESSION_LEVEL
  ) {
    return false;
  }

  if (params.compressionMethod === "filesize") {
    return params.fileSizeValue.trim() !== "";
  }
  return true;
}

export const useCompressParameters = (): CompressParametersHook => {
  return useBaseParameters({
    defaultParameters,
    endpointName: "compress-pdf",
    validateFn: validateCompressParameters,
  });
};
