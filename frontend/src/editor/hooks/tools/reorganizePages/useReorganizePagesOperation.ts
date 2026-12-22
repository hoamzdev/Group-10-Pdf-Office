import { useTranslation } from "react-i18next";
import {
  defineSingleFileTool,
  useToolOperation,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  objectToFormData,
  type ToolApiParams,
  type ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";
import {
  ReorganizePagesParameters,
  defaultReorganizePagesParameters,
} from "@editor/hooks/tools/reorganizePages/useReorganizePagesParameters";

const ENDPOINT = "/api/v1/general/rearrange-pages" satisfies ToolEndpoint;
type ReorganizePagesApiParams = ToolApiParams[typeof ENDPOINT];

export const reorganizePagesToApiParams = (
  parameters: ReorganizePagesParameters,
): ReorganizePagesApiParams => {
  const apiParams: ReorganizePagesApiParams = {};
  if (parameters.customMode) {
    apiParams.customMode =
      parameters.customMode as ReorganizePagesApiParams["customMode"];
  }
  if (parameters.pageNumbers) {
    apiParams.pageNumbers = parameters.pageNumbers.replace(/\s+/g, "");
  }
  return apiParams;
};

export const reorganizePagesFromApiParams = (
  apiParams: ReorganizePagesApiParams,
): Partial<ReorganizePagesParameters> => ({
  customMode:
    apiParams.customMode ?? defaultReorganizePagesParameters.customMode,
  pageNumbers:
    apiParams.pageNumbers ?? defaultReorganizePagesParameters.pageNumbers,
});

const buildFormData = (
  parameters: ReorganizePagesParameters,
  file: File,
): FormData =>
  objectToFormData(reorganizePagesToApiParams(parameters), {
    fileInput: file,
  });

export const reorganizePagesOperationConfig = defineSingleFileTool({
  buildFormData,
  toApiParams: reorganizePagesToApiParams,
  fromApiParams: reorganizePagesFromApiParams,
  operationType: "reorganizePages",
  endpoint: ENDPOINT,
});

export const useReorganizePagesOperation = () => {
  const { t } = useTranslation();
  return useToolOperation<ReorganizePagesParameters>({
    ...reorganizePagesOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t("reorganizePages.error.failed", "Failed to reorganize pages"),
    ),
  });
};
