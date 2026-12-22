import { useState } from "react";

export interface ReorganizePagesParameters {
  customMode: string; 
  pageNumbers: string; 
}

export const defaultReorganizePagesParameters: ReorganizePagesParameters = {
  customMode: "",
  pageNumbers: "",
};

export const useReorganizePagesParameters = () => {
  const [parameters, setParameters] = useState<ReorganizePagesParameters>(
    defaultReorganizePagesParameters,
  );

  const updateParameter = <K extends keyof ReorganizePagesParameters>(
    key: K,
    value: ReorganizePagesParameters[K],
  ) => {
    setParameters((prev) => ({ ...prev, [key]: value }));
  };

  const resetParameters = () => setParameters(defaultReorganizePagesParameters);

  const validateParameters = (): boolean => {
    const requiresOrder =
      parameters.customMode === "" || parameters.customMode === "DUPLICATE";
    return requiresOrder ? parameters.pageNumbers.trim().length > 0 : true;
  };

  return {
    parameters,
    updateParameter,
    resetParameters,
    validateParameters,
  };
};
