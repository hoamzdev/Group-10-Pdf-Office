import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";
import { validatePageNumbers } from "@editor/utils/pageSelection";

export interface RemovePagesParameters extends BaseParameters {
  pageNumbers: string; 
}

export const defaultParameters: RemovePagesParameters = {
  pageNumbers: "",
};

export type RemovePagesParametersHook =
  BaseParametersHook<RemovePagesParameters>;

export function validateRemovePagesParameters(
  params: RemovePagesParameters,
): boolean {
  return validatePageNumbers(params.pageNumbers);
}

export const useRemovePagesParameters = (): RemovePagesParametersHook => {
  return useBaseParameters({
    defaultParameters,
    endpointName: "remove-pages",
    validateFn: validateRemovePagesParameters,
  });
};
