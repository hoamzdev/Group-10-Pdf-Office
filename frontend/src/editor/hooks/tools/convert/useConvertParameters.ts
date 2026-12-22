import {
  COLOR_TYPES,
  OUTPUT_OPTIONS,
  FIT_OPTIONS,
  CONVERSION_MATRIX,
  type ColorType,
  type OutputOption,
  type FitOption,
} from "@editor/constants/convertConstants";
import {
  getEndpointName as getEndpointNameUtil,
  getEndpointUrl,
  isImageFormat,
  isWebFormat,
  getAvailableToExtensions as getAvailableToExtensionsUtil,
} from "@editor/utils/convertUtils";
import { detectFileExtension as detectFileExtensionUtil } from "@editor/utils/fileUtils";
import { BaseParameters } from "@editor/types/parameters";
import {
  useBaseParameters,
  BaseParametersHook,
} from "@editor/hooks/tools/shared/useBaseParameters";
import { useCallback, useMemo } from "react";

export interface ConvertParameters extends BaseParameters {
  fromExtension: string;
  toExtension: string;
  imageOptions: {
    colorType: ColorType;
    dpi: number;
    singleOrMultiple: OutputOption;
    fitOption: FitOption;
    autoRotate: boolean;
    combineImages: boolean;
  };
  htmlOptions: {
    zoomLevel: number;
  };
  emailOptions: {
    includeAttachments: boolean;
    maxAttachmentSizeMB: number;
    downloadHtml: boolean;
    includeAllRecipients: boolean;
  };
  pdfaOptions: {
    outputFormat: string;
    strict?: boolean;
  };
  pdfUaOptions: {
    profile: string;
    language: string;
    overrideLanguage: boolean;
    title: string;
    embedFonts: boolean;
    
    altText: string;
  };
  pdfxOptions: {
    outputFormat: string;
  };
  cbrOptions: {
    optimizeForEbook: boolean;
  };
  pdfToCbrOptions: {
    dpi: number;
  };
  cbzOptions: {
    optimizeForEbook: boolean;
  };
  cbzOutputOptions: {
    dpi: number;
  };
  ebookOptions?: {
    embedAllFonts: boolean;
    includeTableOfContents: boolean;
    includePageNumbers: boolean;
    optimizeForEbook: boolean;
  };
  epubOptions?: {
    detectChapters: boolean;
    targetDevice: string;
    outputFormat: string;
  };
  
  useCloudOfficeConvert?: boolean;
  isSmartDetection: boolean;
  smartDetectionType: "mixed" | "images" | "web" | "none";
}

export interface ConvertParametersHook extends BaseParametersHook<ConvertParameters> {
  getEndpoint: () => string;
  getAvailableToExtensions: (
    fromExtension: string,
  ) => Array<{ value: string; label: string; group: string }>;
  analyzeFileTypes: (files: Array<{ name: string }>) => void;
}

export const defaultParameters: ConvertParameters = {
  fromExtension: "",
  toExtension: "",
  imageOptions: {
    colorType: COLOR_TYPES.COLOR,
    dpi: 300,
    singleOrMultiple: OUTPUT_OPTIONS.MULTIPLE,
    fitOption: FIT_OPTIONS.MAINTAIN_ASPECT,
    autoRotate: true,
    combineImages: true,
  },
  htmlOptions: {
    zoomLevel: 1.0,
  },
  emailOptions: {
    includeAttachments: true,
    maxAttachmentSizeMB: 10,
    downloadHtml: false,
    includeAllRecipients: false,
  },
  pdfaOptions: {
    outputFormat: "pdfa-2b",
    strict: false,
  },
  pdfUaOptions: {
    profile: "ua1",
    language: "en-US",
    overrideLanguage: false,
    title: "",
    embedFonts: true,
    altText: "",
  },
  pdfxOptions: {
    outputFormat: "pdfx",
  },
  cbrOptions: {
    optimizeForEbook: false,
  },
  pdfToCbrOptions: {
    dpi: 150,
  },
  cbzOptions: {
    optimizeForEbook: false,
  },
  cbzOutputOptions: {
    dpi: 150,
  },
  ebookOptions: {
    embedAllFonts: false,
    includeTableOfContents: false,
    includePageNumbers: false,
    optimizeForEbook: false,
  },
  epubOptions: {
    detectChapters: true,
    targetDevice: "TABLET_PHONE_IMAGES",
    outputFormat: "EPUB",
  },
  isSmartDetection: false,
  smartDetectionType: "none",
};

export const validateConvertParameters = (
  params: ConvertParameters,
): boolean => {
  const { fromExtension, toExtension } = params;

  if (!fromExtension || !toExtension) return false;

  let supportedToExtensions: string[];
  if (fromExtension.startsWith("file-")) {
    
    supportedToExtensions = CONVERSION_MATRIX["any"] || [];
  } else {
    
    supportedToExtensions = CONVERSION_MATRIX[fromExtension] || [];
  }

  if (!supportedToExtensions.includes(toExtension)) {
    return false;
  }

  return true;
};

const getEndpointName = (params: ConvertParameters): string => {
  const { fromExtension, toExtension, isSmartDetection, smartDetectionType } =
    params;

  if (isSmartDetection) {
    if (smartDetectionType === "mixed") {
      
      return "file-to-pdf";
    } else if (smartDetectionType === "images") {
      
      return "img-to-pdf";
    } else if (smartDetectionType === "web") {
      
      return "html-to-pdf";
    }
  }

  if (fromExtension.startsWith("file-")) {
    
    return "file-to-pdf";
  }

  return getEndpointNameUtil(fromExtension, toExtension);
};

export const useConvertParameters = (): ConvertParametersHook => {
  const config = useMemo(
    () => ({
      defaultParameters,
      endpointName: getEndpointName,
      validateFn: validateConvertParameters,
    }),
    [],
  );

  const baseHook = useBaseParameters(config);

  const getEndpoint = () => {
    const { fromExtension, toExtension, isSmartDetection, smartDetectionType } =
      baseHook.parameters;

    if (isSmartDetection) {
      if (smartDetectionType === "mixed") {
        
        return "/api/v1/convert/file/pdf";
      } else if (smartDetectionType === "images") {
        
        return "/api/v1/convert/img/pdf";
      } else if (smartDetectionType === "web") {
        
        return "/api/v1/convert/html/pdf";
      }
    }

    if (fromExtension.startsWith("file-")) {
      
      return "/api/v1/convert/file/pdf";
    }

    return getEndpointUrl(fromExtension, toExtension);
  };

  const getAvailableToExtensions = getAvailableToExtensionsUtil;

  const analyzeFileTypes = useCallback(
    (files: Array<{ name: string }>) => {
      if (files.length === 0) {
        
        baseHook.setParameters((prev) => {
          
          if (
            prev.isSmartDetection === false &&
            prev.smartDetectionType === "none"
          ) {
            return prev; 
          }

          return {
            ...prev,
            isSmartDetection: false,
            smartDetectionType: "none",
            // Don't reset fromExtension and toExtension - let user keep their choices
          };
        });
        return;
      }

      if (files.length === 1) {
        
        const detectedExt = detectFileExtensionUtil(files[0].name);
        let fromExt = detectedExt;
        let availableTargets = detectedExt
          ? CONVERSION_MATRIX[detectedExt] || []
          : [];

        if (availableTargets.length === 0 && detectedExt) {
          fromExt = `file-${detectedExt}`; 
          availableTargets = CONVERSION_MATRIX["any"] || [];
        } else if (availableTargets.length === 0) {
          
          fromExt = "any";
          availableTargets = CONVERSION_MATRIX["any"] || [];
        }

        baseHook.setParameters((prev) => {
          
          const currentToExt = prev.toExtension;
          const isCurrentToExtValid = availableTargets.includes(currentToExt);

          let newToExtension = currentToExt;
          if (!currentToExt || !isCurrentToExtValid) {
            newToExtension =
              availableTargets.length === 1 ? availableTargets[0] : "";
          }

          const newState = {
            ...prev,
            isSmartDetection: false,
            smartDetectionType: "none" as const,
            fromExtension: fromExt,
            toExtension: newToExtension,
          };

          if (
            prev.isSmartDetection === newState.isSmartDetection &&
            prev.smartDetectionType === newState.smartDetectionType &&
            prev.fromExtension === newState.fromExtension &&
            prev.toExtension === newState.toExtension
          ) {
            return prev; 
          }

          return newState;
        });
        return;
      }

      const extensions = files.map((file) =>
        detectFileExtensionUtil(file.name),
      );
      const uniqueExtensions = [...new Set(extensions)];

      if (uniqueExtensions.length === 1) {
        
        const detectedExt = uniqueExtensions[0];
        let fromExt = detectedExt;
        let availableTargets = CONVERSION_MATRIX[detectedExt] || [];

        if (availableTargets.length === 0) {
          fromExt = "any";
          availableTargets = CONVERSION_MATRIX["any"] || [];
        }

        baseHook.setParameters((prev) => {
          
          const currentToExt = prev.toExtension;
          const isCurrentToExtValid = availableTargets.includes(currentToExt);

          let newToExtension = currentToExt;
          if (!currentToExt || !isCurrentToExtValid) {
            newToExtension =
              availableTargets.length === 1 ? availableTargets[0] : "";
          }

          const newState = {
            ...prev,
            isSmartDetection: false,
            smartDetectionType: "none" as const,
            fromExtension: fromExt,
            toExtension: newToExtension,
          };

          if (
            prev.isSmartDetection === newState.isSmartDetection &&
            prev.smartDetectionType === newState.smartDetectionType &&
            prev.fromExtension === newState.fromExtension &&
            prev.toExtension === newState.toExtension
          ) {
            return prev; 
          }

          return newState;
        });
      } else {
        
        const allImages = uniqueExtensions.every((ext) => isImageFormat(ext));
        const allWeb = uniqueExtensions.every((ext) => isWebFormat(ext));

        if (allImages) {
          
          baseHook.setParameters((prev) => {
            
            if (
              prev.isSmartDetection === true &&
              prev.smartDetectionType === "images" &&
              prev.fromExtension === "image" &&
              prev.toExtension === "pdf"
            ) {
              return prev; 
            }

            return {
              ...prev,
              isSmartDetection: true,
              smartDetectionType: "images",
              fromExtension: "image",
              toExtension: "pdf",
            };
          });
        } else if (allWeb) {
          
          baseHook.setParameters((prev) => {
            
            if (
              prev.isSmartDetection === true &&
              prev.smartDetectionType === "web" &&
              prev.fromExtension === "html" &&
              prev.toExtension === "pdf"
            ) {
              return prev; 
            }

            return {
              ...prev,
              isSmartDetection: true,
              smartDetectionType: "web",
              fromExtension: "html",
              toExtension: "pdf",
            };
          });
        } else {
          
          baseHook.setParameters((prev) => {
            
            if (
              prev.isSmartDetection === true &&
              prev.smartDetectionType === "mixed" &&
              prev.fromExtension === "any" &&
              prev.toExtension === "pdf"
            ) {
              return prev; 
            }

            return {
              ...prev,
              isSmartDetection: true,
              smartDetectionType: "mixed",
              fromExtension: "any",
              toExtension: "pdf",
            };
          });
        }
      }
    },
    [baseHook.setParameters],
  );

  return {
    ...baseHook,
    getEndpoint,
    getAvailableToExtensions,
    analyzeFileTypes,
  };
};
