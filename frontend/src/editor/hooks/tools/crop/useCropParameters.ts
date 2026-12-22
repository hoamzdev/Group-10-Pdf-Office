import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";
import { useCallback } from "react";
import {
  Rectangle,
  PDFBounds,
  constrainCropAreaToPDF,
  createDefaultCropArea,
  createFullPDFCropArea,
  roundCropArea,
  isRectangle,
} from "@editor/utils/cropCoordinates";
import { DEFAULT_CROP_AREA } from "@editor/constants/cropConstants";
import { validatePageNumbers } from "@editor/utils/pageSelection";

export interface CropParameters extends BaseParameters {
  cropArea: Rectangle;
  autoCrop: boolean;
  
  pageNumbers: string;
}

export const defaultParameters: CropParameters = {
  cropArea: DEFAULT_CROP_AREA,
  autoCrop: false,
  pageNumbers: "all",
};

export type CropParametersHook = BaseParametersHook<CropParameters> & {
  
  setCropArea: (cropArea: Rectangle, pdfBounds?: PDFBounds) => void;
  
  getCropArea: () => Rectangle;
  
  resetToDefaultCropArea: (pdfBounds: PDFBounds) => void;
  
  resetToFullPDF: (pdfBounds: PDFBounds) => void;
  
  isCropAreaValid: (pdfBounds?: PDFBounds) => boolean;
  
  isFullPDFCrop: (pdfBounds?: PDFBounds) => boolean;
  
  updateCropAreaConstrained: (
    cropArea: Partial<Rectangle>,
    pdfBounds?: PDFBounds,
  ) => void;
};

export function validateCropParameters(params: CropParameters): boolean {
  const rect = params.cropArea;
  
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.width > 0 &&
    rect.height > 0 &&
    validatePageNumbers(params.pageNumbers)
  );
}

export const useCropParameters = (): CropParametersHook => {
  const baseHook = useBaseParameters({
    defaultParameters,
    endpointName: "crop",
    validateFn: validateCropParameters,
  });

  const getCropArea = useCallback((): Rectangle => {
    return baseHook.parameters.cropArea;
  }, [baseHook.parameters]);

  const setCropArea = useCallback(
    (cropArea: Rectangle, pdfBounds?: PDFBounds) => {
      let finalCropArea = roundCropArea(cropArea);

      if (pdfBounds) {
        finalCropArea = constrainCropAreaToPDF(finalCropArea, pdfBounds);
      }
      baseHook.updateParameter("cropArea", finalCropArea);
    },
    [baseHook],
  );

  const resetToDefaultCropArea = useCallback(
    (pdfBounds: PDFBounds) => {
      const defaultCropArea = createDefaultCropArea(pdfBounds);
      setCropArea(defaultCropArea);
    },
    [setCropArea],
  );

  const resetToFullPDF = useCallback(
    (pdfBounds: PDFBounds) => {
      const fullCropArea = createFullPDFCropArea(pdfBounds);
      setCropArea(fullCropArea);
    },
    [setCropArea],
  );

  const isCropAreaValid = useCallback(
    (_pdfBounds?: PDFBounds): boolean => {
      const cropArea = getCropArea();
      return cropArea.width > 0 && cropArea.height > 0;
    },
    [getCropArea],
  );

  const isFullPDFCrop = useCallback(
    (pdfBounds?: PDFBounds): boolean => {
      if (!pdfBounds) return false;

      const cropArea = getCropArea();
      const tolerance = 0.5; 

      return (
        Math.abs(cropArea.x) < tolerance &&
        Math.abs(cropArea.y) < tolerance &&
        Math.abs(cropArea.width - pdfBounds.actualWidth) < tolerance &&
        Math.abs(cropArea.height - pdfBounds.actualHeight) < tolerance
      );
    },
    [getCropArea],
  );

  const updateCropAreaConstrained = useCallback(
    (partialCropArea: Partial<Rectangle>, pdfBounds?: PDFBounds) => {
      const currentCropArea = getCropArea();
      const newCropArea = { ...currentCropArea, ...partialCropArea };
      setCropArea(newCropArea, pdfBounds);
    },
    [getCropArea, setCropArea],
  );

  const validateParameters = useCallback(
    (pdfBounds?: PDFBounds): boolean => {
      return baseHook.validateParameters() && isCropAreaValid(pdfBounds);
    },
    [baseHook, isCropAreaValid],
  );

  const updateParameter = useCallback(
    <K extends keyof CropParameters>(
      parameter: K,
      value: CropParameters[K],
    ) => {
      if (isRectangle(value)) {
        value.x = Math.max(0.1, value.x); 
        value.x = Math.max(0.1, value.y); 
        value.width = Math.max(0, value.width); 
        value.height = Math.max(0, value.height); 
      }

      baseHook.updateParameter(parameter, value);
    },
    [baseHook],
  );

  return {
    ...baseHook,
    updateParameter,
    validateParameters: () => validateParameters(),
    setCropArea,
    getCropArea,
    resetToDefaultCropArea,
    resetToFullPDF,
    isCropAreaValid,
    isFullPDFCrop,
    updateCropAreaConstrained,
  };
};
