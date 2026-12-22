import { useCallback } from "react";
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
  ExtractImagesParameters,
  defaultParameters,
} from "@editor/hooks/tools/extractImages/useExtractImagesParameters";
import { useToolResources } from "@editor/hooks/tools/shared/useToolResources";

const ENDPOINT = "/api/v1/misc/extract-images" satisfies ToolEndpoint;
type ExtractImagesApiParams = ToolApiParams[typeof ENDPOINT];

export const extractImagesToApiParams = (
  parameters: ExtractImagesParameters,
): ExtractImagesApiParams => ({
  format: parameters.format as ExtractImagesApiParams["format"],
});

export const extractImagesFromApiParams = (
  apiParams: ExtractImagesApiParams,
): Partial<ExtractImagesParameters> => ({
  format: apiParams.format as ExtractImagesParameters["format"],
});

export const buildExtractImagesFormData = (
  parameters: ExtractImagesParameters,
  file: File,
): FormData =>
  objectToFormData(extractImagesToApiParams(parameters), { fileInput: file });

export const extractImagesOperationConfig = defineSingleFileTool({
  buildFormData: buildExtractImagesFormData,
  toApiParams: extractImagesToApiParams,
  fromApiParams: extractImagesFromApiParams,
  operationType: "extractImages",
  endpoint: ENDPOINT,
  defaultParameters,
});

export const useExtractImagesOperation = () => {
  const { t } = useTranslation();
  const { extractZipFiles } = useToolResources();

  const responseHandler = useCallback(
    async (blob: Blob, _originalFiles: File[]): Promise<File[]> => {
      
      return await extractZipFiles(blob);
    },
    [extractZipFiles],
  );

  return useToolOperation<ExtractImagesParameters>({
    ...extractImagesOperationConfig,
    responseHandler,
    getErrorMessage: createStandardErrorHandler(
      t(
        "extractImages.error.failed",
        "An error occurred while extracting images from the PDF.",
      ),
    ),
  });
};
