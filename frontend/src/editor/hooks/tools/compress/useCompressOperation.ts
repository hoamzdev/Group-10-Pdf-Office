import { useTranslation } from "react-i18next";
import {
  useToolOperation,
  defineSingleFileTool,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  objectToFormData,
  type ToolApiParams,
  type ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";
import {
  validateCompressParameters,
  CompressParameters,
  defaultParameters,
} from "@editor/hooks/tools/compress/useCompressParameters";

const ENDPOINT = "/api/v1/misc/compress-pdf" satisfies ToolEndpoint;
type CompressApiParams = ToolApiParams[typeof ENDPOINT];

export const compressToApiParams = (
  parameters: CompressParameters,
): CompressApiParams => {
  const apiParams: CompressApiParams = {

    optimizeLevel:
      parameters.compressionLevel as CompressApiParams["optimizeLevel"],
    grayscale: parameters.grayscale ?? false,
    lineArt: parameters.lineArt,
    linearize: parameters.linearize,
  };

  if (parameters.compressionMethod === "filesize" && parameters.fileSizeValue) {
    apiParams.expectedOutputSize = `${parameters.fileSizeValue}${parameters.fileSizeUnit}`;
  }

  if (parameters.lineArt) {
    apiParams.lineArtThreshold = parameters.lineArtThreshold;
    apiParams.lineArtEdgeLevel = parameters.lineArtEdgeLevel;
  }

  return apiParams;
};

export const compressFromApiParams = (
  apiParams: CompressApiParams,
): Partial<CompressParameters> => {
  const result: Partial<CompressParameters> = {
    compressionLevel: apiParams.optimizeLevel,
    grayscale: apiParams.grayscale ?? defaultParameters.grayscale,
    lineArt: apiParams.lineArt ?? defaultParameters.lineArt,
    linearize: apiParams.linearize ?? defaultParameters.linearize,
  };

  if (apiParams.lineArtThreshold !== undefined) {
    result.lineArtThreshold = apiParams.lineArtThreshold;
  }
  if (apiParams.lineArtEdgeLevel !== undefined) {
    result.lineArtEdgeLevel = apiParams.lineArtEdgeLevel;
  }

  if (apiParams.expectedOutputSize) {
    result.compressionMethod = "filesize";
    const match = /^(\d+(?:\.\d+)?)(KB|MB)$/i.exec(
      apiParams.expectedOutputSize,
    );
    if (match) {
      result.fileSizeValue = match[1];
      result.fileSizeUnit = match[2].toUpperCase() as "KB" | "MB";
    }
  } else {
    result.compressionMethod = "quality";
  }

  return result;
};

export const buildCompressFormData = (
  parameters: CompressParameters,
  file: File,
): FormData =>
  objectToFormData(compressToApiParams(parameters), { fileInput: file });

export const compressOperationConfig = defineSingleFileTool({
  validateParams: validateCompressParameters,
  buildFormData: buildCompressFormData,
  toApiParams: compressToApiParams,
  fromApiParams: compressFromApiParams,
  operationType: "compress",
  endpoint: ENDPOINT,
  defaultParameters,
});

export const useCompressOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<CompressParameters>({
    ...compressOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t(
        "compress.error.failed",
        "An error occurred while compressing the PDF.",
      ),
    ),
  });
};
