import { useTranslation } from "react-i18next";
import {
  useToolOperation,
  ToolOperationHook,
  defineSingleFileTool,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  validateSignParameters,
  SignParameters,
  DEFAULT_PARAMETERS,
} from "@editor/hooks/tools/sign/useSignParameters";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";

export const buildSignFormData = (
  params: SignParameters,
  file: File,
): FormData => {
  const formData = new FormData();
  formData.append("fileInput", file);

  if (params.signatureData) {
    formData.append("signatureData", params.signatureData);
  }

  if (params.signaturePosition) {
    formData.append("x", params.signaturePosition.x.toString());
    formData.append("y", params.signaturePosition.y.toString());
    formData.append("width", params.signaturePosition.width.toString());
    formData.append("height", params.signaturePosition.height.toString());
    formData.append("page", params.signaturePosition.page.toString());
  }

  formData.append("signatureType", params.signatureType || "canvas");

  if (params.reason) {
    formData.append("reason", params.reason);
  }
  if (params.location) {
    formData.append("location", params.location);
  }
  if (params.signerName) {
    formData.append("signerName", params.signerName);
  }

  return formData;
};

export const signOperationConfig = defineSingleFileTool({
  validateParams: validateSignParameters,
  buildFormData: buildSignFormData,
  operationType: "sign",

  endpoint: null,
  defaultParameters: DEFAULT_PARAMETERS,
});

export const useSignOperation = (): ToolOperationHook<SignParameters> => {
  const { t } = useTranslation();

  return useToolOperation<SignParameters>({
    ...signOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t("sign.error.failed", "An error occurred while signing the PDF."),
    ),
  });
};
