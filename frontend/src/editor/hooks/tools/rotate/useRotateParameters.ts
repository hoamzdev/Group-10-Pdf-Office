import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";
import { useMemo, useCallback } from "react";

export const normalizeAngle = (angle: number): number => {
  return ((angle % 360) + 360) % 360;
};

export interface RotateParameters extends BaseParameters {
  angle: number; 
}

export const defaultParameters: RotateParameters = {
  angle: 0,
};

export type RotateParametersHook = BaseParametersHook<RotateParameters> & {
  rotateClockwise: () => void;
  rotateAnticlockwise: () => void;
  hasRotation: boolean;
  normalizeAngle: (angle: number) => number;
};

export function validateRotateParameters(params: RotateParameters): boolean {
  
  return params.angle % 90 === 0;
}

export const useRotateParameters = (): RotateParametersHook => {
  const baseHook = useBaseParameters({
    defaultParameters,
    endpointName: "rotate-pdf",
    validateFn: validateRotateParameters,
  });

  const rotateClockwise = useCallback(() => {
    baseHook.updateParameter("angle", baseHook.parameters.angle + 90);
  }, [baseHook]);

  const rotateAnticlockwise = useCallback(() => {
    baseHook.updateParameter("angle", baseHook.parameters.angle - 90);
  }, [baseHook]);

  const hasRotation = useMemo(() => {
    const normalized = normalizeAngle(baseHook.parameters.angle);
    return normalized !== 0;
  }, [baseHook.parameters.angle, normalizeAngle]);

  const updateParameter = useCallback(
    <K extends keyof RotateParameters>(
      parameter: K,
      value: RotateParameters[K],
    ) => {
      baseHook.updateParameter(parameter, value);
    },
    [baseHook],
  );

  return {
    ...baseHook,
    updateParameter,
    rotateClockwise,
    rotateAnticlockwise,
    hasRotation,
    normalizeAngle,
  };
};
