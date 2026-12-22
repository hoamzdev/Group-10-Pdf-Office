import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";

export interface RemoveBlanksParameters extends BaseParameters {
  threshold: number; 
  whitePercent: number; 
  includeBlankPages: boolean; 
}

export const defaultParameters: RemoveBlanksParameters = {
  threshold: 10,
  whitePercent: 99.9,
  includeBlankPages: false,
};

export type RemoveBlanksParametersHook =
  BaseParametersHook<RemoveBlanksParameters>;

export function validateRemoveBlanksParameters(
  params: RemoveBlanksParameters,
): boolean {
  return (
    params.threshold >= 0 &&
    params.threshold <= 255 &&
    params.whitePercent > 0 &&
    params.whitePercent <= 100
  );
}

export const useRemoveBlanksParameters = (): RemoveBlanksParametersHook => {
  return useBaseParameters({
    defaultParameters,
    endpointName: "remove-blanks",
    validateFn: validateRemoveBlanksParameters,
  });
};
