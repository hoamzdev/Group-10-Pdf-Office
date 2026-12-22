import { useCallback } from "react";
import axios from "axios";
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
import { normalizeAxiosErrorData } from "@editor/services/errorUtils";
import {
  ExtractImagesParameters,
  defaultParameters,
} from "@editor/hooks/tools/extractImages/useExtractImagesParameters";
import { useToolResources } from "@editor/hooks/tools/shared/useToolResources";

const ENDPOINT = "/api/v1/misc/extract-images" satisfies ToolEndpoint;
type ExtractImagesApiParams = ToolApiParams[typeof ENDPOINT];

const NO_IMAGES_FOUND_REGEX =
  /"code"\s*:\s*"no_images_found"|no embedded images were found in this pdf/i;

const isNoImagesFoundError = async (error: unknown): Promise<boolean> => {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) {
    return false;
  }
  const normalized = await normalizeAxiosErrorData(error.response.data);
  if (typeof normalized === "string") {
    return NO_IMAGES_FOUND_REGEX.test(normalized);
  }
  if (normalized && typeof normalized === "object") {
    const { code, message } = normalized as {
      code?: unknown;
      message?: unknown;
    };
    if (code === "no_images_found") return true;
    if (typeof message === "string" && NO_IMAGES_FOUND_REGEX.test(message)) {
      return true;
    }
  }
  return false;
};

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

  const fallbackErrorHandler = createStandardErrorHandler(
    t(
      "extractImages.error.failed",
      "An error occurred while extracting images from the PDF.",
    ),
  );

  const getErrorMessage = useCallback(
    async (error: unknown): Promise<string | null> => {
      if (await isNoImagesFoundError(error)) {
        return null;
      }
      return fallbackErrorHandler(error);
    },
    [fallbackErrorHandler],
  );

  return useToolOperation<ExtractImagesParameters>({
    ...extractImagesOperationConfig,
    responseHandler,
    getErrorMessage,
  });
};
