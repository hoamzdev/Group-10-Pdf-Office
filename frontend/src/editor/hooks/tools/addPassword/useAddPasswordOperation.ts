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
  validateAddPasswordParameters,
  AddPasswordFullParameters,
  defaultParameters,
} from "@editor/hooks/tools/addPassword/useAddPasswordParameters";
import { defaultParameters as permissionsDefaults } from "@editor/hooks/tools/addPassword/usePermissionsParameters";

const ENDPOINT = "/api/v1/security/add-password" satisfies ToolEndpoint;
type AddPasswordApiParams = ToolApiParams[typeof ENDPOINT];

export const addPasswordToApiParams = (
  parameters: AddPasswordFullParameters,
): AddPasswordApiParams => ({
  password: parameters.password,
  ownerPassword: parameters.ownerPassword,
  
  keyLength: parameters.keyLength as AddPasswordApiParams["keyLength"],
  preventAssembly: parameters.permissions.preventAssembly ?? false,
  preventExtractContent: parameters.permissions.preventExtractContent ?? false,
  preventExtractForAccessibility:
    parameters.permissions.preventExtractForAccessibility ?? false,
  preventFillInForm: parameters.permissions.preventFillInForm ?? false,
  preventModify: parameters.permissions.preventModify ?? false,
  preventModifyAnnotations:
    parameters.permissions.preventModifyAnnotations ?? false,
  preventPrinting: parameters.permissions.preventPrinting ?? false,
  preventPrintingFaithful:
    parameters.permissions.preventPrintingFaithful ?? false,
});

export const addPasswordFromApiParams = (
  apiParams: AddPasswordApiParams,
): Partial<AddPasswordFullParameters> => ({
  password: apiParams.password ?? defaultParameters.password,
  ownerPassword: apiParams.ownerPassword ?? defaultParameters.ownerPassword,
  keyLength: apiParams.keyLength ?? defaultParameters.keyLength,
  permissions: {
    preventAssembly:
      apiParams.preventAssembly ?? permissionsDefaults.preventAssembly,
    preventExtractContent:
      apiParams.preventExtractContent ??
      permissionsDefaults.preventExtractContent,
    preventExtractForAccessibility:
      apiParams.preventExtractForAccessibility ??
      permissionsDefaults.preventExtractForAccessibility,
    preventFillInForm:
      apiParams.preventFillInForm ?? permissionsDefaults.preventFillInForm,
    preventModify: apiParams.preventModify ?? permissionsDefaults.preventModify,
    preventModifyAnnotations:
      apiParams.preventModifyAnnotations ??
      permissionsDefaults.preventModifyAnnotations,
    preventPrinting:
      apiParams.preventPrinting ?? permissionsDefaults.preventPrinting,
    preventPrintingFaithful:
      apiParams.preventPrintingFaithful ??
      permissionsDefaults.preventPrintingFaithful,
  },
});

export const buildAddPasswordFormData = (
  parameters: AddPasswordFullParameters,
  file: File,
): FormData =>
  objectToFormData(addPasswordToApiParams(parameters), { fileInput: file });

const fullDefaultParameters: AddPasswordFullParameters = {
  ...defaultParameters,
  permissions: permissionsDefaults,
};

export const addPasswordOperationConfig = defineSingleFileTool({
  validateParams: validateAddPasswordParameters,
  buildFormData: buildAddPasswordFormData,
  toApiParams: addPasswordToApiParams,
  fromApiParams: addPasswordFromApiParams,
  operationType: "addPassword",
  endpoint: ENDPOINT,
  defaultParameters: fullDefaultParameters,
});

export const useAddPasswordOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<AddPasswordFullParameters>({
    ...addPasswordOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t(
        "addPassword.error.failed",
        "An error occurred while encrypting the PDF.",
      ),
    ),
  });
};
