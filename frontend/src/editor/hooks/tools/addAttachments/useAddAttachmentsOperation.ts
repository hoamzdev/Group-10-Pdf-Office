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
  AddAttachmentsParameters,
  DEFAULT_ADD_ATTACHMENTS_PARAMETERS,
} from "@editor/hooks/tools/addAttachments/useAddAttachmentsParameters";

const ENDPOINT = "/api/v1/misc/add-attachments" satisfies ToolEndpoint;
type AddAttachmentsApiParams = ToolApiParams[typeof ENDPOINT];

export const addAttachmentsToApiParams = (
  _parameters: AddAttachmentsParameters,
): AddAttachmentsApiParams => ({
  attachments: [],
});

export const addAttachmentsFromApiParams = (
  apiParams: AddAttachmentsApiParams,
): Partial<AddAttachmentsParameters> => ({
  convertToPdfA3b:
    apiParams.convertToPdfA3b ??
    DEFAULT_ADD_ATTACHMENTS_PARAMETERS.convertToPdfA3b,
});

const buildFormData = (
  parameters: AddAttachmentsParameters,
  file: File,
): FormData =>
  objectToFormData(addAttachmentsToApiParams(parameters), {
    fileInput: file,
    attachments: (parameters.attachments || []).filter(Boolean),
  });

export const addAttachmentsOperationConfig = defineSingleFileTool({
  buildFormData,
  toApiParams: addAttachmentsToApiParams,
  fromApiParams: addAttachmentsFromApiParams,
  operationType: "addAttachments",
  endpoint: ENDPOINT,
  defaultParameters: DEFAULT_ADD_ATTACHMENTS_PARAMETERS,
});

export const useAddAttachmentsOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<AddAttachmentsParameters>({
    ...addAttachmentsOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t(
        "addAttachments.error.failed",
        "An error occurred while adding attachments to the PDF.",
      ),
    ),
  });
};
