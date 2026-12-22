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
  validateRotateParameters,
  RotateParameters,
  defaultParameters,
  normalizeAngle,
} from "@editor/hooks/tools/rotate/useRotateParameters";

const ENDPOINT = "/api/v1/general/rotate-pdf" satisfies ToolEndpoint;
type RotateApiParams = ToolApiParams[typeof ENDPOINT];

export const rotateToApiParams = (
  parameters: RotateParameters,
): RotateApiParams => ({

  angle: normalizeAngle(parameters.angle) as RotateApiParams["angle"],
});

export const rotateFromApiParams = (
  apiParams: RotateApiParams,
): Partial<RotateParameters> => ({
  angle: apiParams.angle,
});

export const buildRotateFormData = (
  parameters: RotateParameters,
  file: File,
): FormData =>
  objectToFormData(rotateToApiParams(parameters), { fileInput: file });

export const rotateOperationConfig = defineSingleFileTool({
  validateParams: validateRotateParameters,
  buildFormData: buildRotateFormData,
  toApiParams: rotateToApiParams,
  fromApiParams: rotateFromApiParams,
  operationType: "rotate",
  endpoint: ENDPOINT,
  defaultParameters,
});

export const useRotateOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<RotateParameters>({
    ...rotateOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t("rotate.error.failed", "An error occurred while rotating the PDF."),
    ),
  });
};
