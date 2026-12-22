import {
  RemovePasswordParameters,
  defaultParameters,
} from "@editor/hooks/tools/removePassword/useRemovePasswordParameters";
import {
  objectToFormData,
  type ToolApiParams,
} from "@editor/hooks/tools/shared/toolApiMapping";
import { REMOVE_PASSWORD_ENDPOINT } from "@editor/constants/toolEndpoints";

export { REMOVE_PASSWORD_ENDPOINT };
type RemovePasswordApiParams = ToolApiParams[typeof REMOVE_PASSWORD_ENDPOINT];

export const removePasswordToApiParams = (
  parameters: RemovePasswordParameters,
): RemovePasswordApiParams => ({
  password: parameters.password,
  ...(parameters.ownerPassword
    ? { ownerPassword: parameters.ownerPassword }
    : {}),
});

export const removePasswordFromApiParams = (
  apiParams: RemovePasswordApiParams,
): Partial<RemovePasswordParameters> => ({
  password: apiParams.password ?? defaultParameters.password,
  ...(apiParams.ownerPassword !== undefined
    ? { ownerPassword: apiParams.ownerPassword }
    : {}),
});

export const buildRemovePasswordFormData = (
  parameters: RemovePasswordParameters,
  file: File,
): FormData => {
  return objectToFormData(removePasswordToApiParams(parameters), {
    fileInput: file,
  });
};
