import { useBaseParameters } from "@editor/hooks/tools/shared/useBaseParameters";

export interface SignaturePosition {
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
}

export interface SignParameters {
  signatureType: "image" | "text" | "canvas";
  signatureData?: string; 
  signaturePosition?: SignaturePosition;
  reason?: string;
  location?: string;
  signerName?: string;
  fontFamily?: string;
  fontSize?: number;
  textColor?: string;
  textAlign?: "left" | "center" | "right";
}

export const DEFAULT_PARAMETERS: SignParameters = {
  signatureType: "canvas",
  reason: "Document signing",
  location: "Digital",
  signerName: "",
  fontFamily: "Helvetica",
  fontSize: 16,
  textColor: "#000000",
  textAlign: "left",
};

export const validateSignParameters = (parameters: SignParameters): boolean => {
  
  if (!parameters.signatureType) return false;

  if (parameters.signaturePosition) {
    const pos = parameters.signaturePosition;
    if (
      pos.x < 0 ||
      pos.y < 0 ||
      pos.width <= 0 ||
      pos.height <= 0 ||
      pos.page < 0
    ) {
      return false;
    }
  }

  if (
    (parameters.signatureType === "image" ||
      parameters.signatureType === "canvas") &&
    !parameters.signatureData
  ) {
    return false;
  }
  
  if (parameters.signatureType === "text" && !parameters.signerName) {
    return false;
  }

  return true;
};

export const useSignParameters = () => {
  return useBaseParameters<SignParameters>({
    defaultParameters: DEFAULT_PARAMETERS,
    endpointName: "add-signature",
    validateFn: validateSignParameters,
  });
};
