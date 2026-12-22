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
  validateRemoveBlanksParameters,
  RemoveBlanksParameters,
  defaultParameters,
} from "@editor/hooks/tools/removeBlanks/useRemoveBlanksParameters";
import { useToolResources } from "@editor/hooks/tools/shared/useToolResources";

const ENDPOINT = "/api/v1/misc/remove-blanks" satisfies ToolEndpoint;
type RemoveBlanksApiParams = ToolApiParams[typeof ENDPOINT];

export const removeBlanksToApiParams = (
  parameters: RemoveBlanksParameters,
): RemoveBlanksApiParams => ({
  threshold: parameters.threshold,
  whitePercent: parameters.whitePercent,
  includeBlankPages: parameters.includeBlankPages,
});

export const removeBlanksFromApiParams = (
  apiParams: RemoveBlanksApiParams,
): Partial<RemoveBlanksParameters> => ({
  threshold: apiParams.threshold,
  whitePercent: apiParams.whitePercent,
  includeBlankPages: apiParams.includeBlankPages,
});

export const buildRemoveBlanksFormData = (
  parameters: RemoveBlanksParameters,
  file: File,
): FormData =>
  objectToFormData(removeBlanksToApiParams(parameters), { fileInput: file });

export const removeBlanksOperationConfig = defineSingleFileTool({
  validateParams: validateRemoveBlanksParameters,
  buildFormData: buildRemoveBlanksFormData,
  toApiParams: removeBlanksToApiParams,
  fromApiParams: removeBlanksFromApiParams,
  operationType: "removeBlanks",
  endpoint: ENDPOINT,
  defaultParameters,
});

export const useRemoveBlanksOperation = () => {
  const { t } = useTranslation();
  const { extractZipFiles } = useToolResources();

  const responseHandler = useCallback(
    async (blob: Blob): Promise<File[]> => {
      
      return await extractZipFiles(blob);
    },
    [extractZipFiles],
  );

  return useToolOperation<RemoveBlanksParameters>({
    ...removeBlanksOperationConfig,
    responseHandler,
    getErrorMessage: createStandardErrorHandler(
      t("removeBlanks.error.failed", "Failed to remove blank pages"),
    ),
  });
};
