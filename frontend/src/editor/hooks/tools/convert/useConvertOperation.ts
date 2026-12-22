import { useCallback, useMemo } from "react";
import axios from "axios";
import apiClient from "@editor/services/apiClient";
import { serverErrorReason } from "@editor/services/errorUtils";
import { useTranslation } from "react-i18next";
import {
  validateConvertParameters,
  ConvertParameters,
  defaultParameters,
} from "@editor/hooks/tools/convert/useConvertParameters";
import { createFileFromApiResponse } from "@editor/utils/fileResponseUtils";
import { splitFileName } from "@editor/utils/fileUtils";
import {
  useToolOperation,
  defineCustomTool,
  CustomProcessorResult,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  getEndpointUrl,
  getEndpointName,
  isImageFormat,
  usesOfficeEngine,
  parseOfficeEngineChoice,
} from "@editor/utils/convertUtils";
import {
  isToolEndpoint,
  type ToolApiParams,
  type ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import {
  CONVERSION_ENDPOINTS,
  COLOR_TYPES,
  OUTPUT_OPTIONS,
  FIT_OPTIONS,
} from "@editor/constants/convertConstants";
import { detectFileExtension } from "@editor/utils/fileUtils";

export const shouldProcessFilesSeparately = (
  selectedFiles: File[],
  parameters: ConvertParameters,
): boolean => {
  return (
    selectedFiles.length > 1 &&
    !(
      parameters.toExtension === "pdf" &&
      (isImageFormat(parameters.fromExtension) ||
        ["image", "svg"].includes(parameters.fromExtension)) &&
      parameters.imageOptions.combineImages
    )
  );
};

const parametersForFile = (
  parameters: ConvertParameters,
  file: File,
): ConvertParameters =>
  parameters.fromExtension === "any" && parameters.toExtension === "pdf"
    ? {
        ...parameters,
        fromExtension: detectFileExtension(file.name) || "any",
        isSmartDetection: false,
        smartDetectionType: "none",
      }
    : parameters;

export const buildConvertFormData = (
  parameters: ConvertParameters,
  selectedFiles: File[],
): FormData => {
  const requestParameters =
    selectedFiles.length === 1
      ? parametersForFile(parameters, selectedFiles[0])
      : parameters;
  const formData = new FormData();
  const {
    fromExtension,
    toExtension,
    imageOptions,
    htmlOptions,
    emailOptions,
    pdfaOptions,
    pdfUaOptions,
    pdfxOptions,
    cbrOptions,
    pdfToCbrOptions,
    cbzOptions,
    cbzOutputOptions,
    ebookOptions,
    epubOptions,
  } = requestParameters;

  selectedFiles.forEach((file) => {
    formData.append("fileInput", file);
  });

  if (
    parameters.useCloudOfficeConvert !== undefined &&
    usesOfficeEngine(fromExtension, toExtension)
  ) {
    formData.append(
      "useCloudOfficeConvert",
      String(parameters.useCloudOfficeConvert),
    );
  }

  if (isImageFormat(toExtension)) {
    formData.append("imageFormat", toExtension);
    formData.append("colorType", imageOptions.colorType);
    formData.append("dpi", imageOptions.dpi.toString());
    formData.append("singleOrMultiple", imageOptions.singleOrMultiple);
  } else if (fromExtension === "pdf" && ["docx", "odt"].includes(toExtension)) {
    formData.append("outputFormat", toExtension);
  } else if (fromExtension === "pdf" && ["pptx", "odp"].includes(toExtension)) {
    formData.append("outputFormat", toExtension);
  } else if (fromExtension === "pdf" && ["txt", "rtf"].includes(toExtension)) {
    formData.append("outputFormat", toExtension);
  } else if (
    (isImageFormat(fromExtension) || fromExtension === "image") &&
    toExtension === "pdf"
  ) {
    formData.append("fitOption", imageOptions.fitOption);
    formData.append("colorType", imageOptions.colorType);
    formData.append("autoRotate", imageOptions.autoRotate.toString());
  } else if (fromExtension === "svg" && toExtension === "pdf") {
    formData.append(
      "combineIntoSinglePdf",
      imageOptions.combineImages.toString(),
    );
  } else if (
    (fromExtension === "html" || fromExtension === "zip") &&
    toExtension === "pdf"
  ) {
    formData.append(
      "zoom",
      parameters.useCloudOfficeConvert
        ? "1"
        : htmlOptions.zoomLevel.toString(),
    );
  } else if (
    (fromExtension === "eml" || fromExtension === "msg") &&
    toExtension === "pdf"
  ) {
    formData.append(
      "includeAttachments",
      emailOptions.includeAttachments.toString(),
    );
    formData.append(
      "maxAttachmentSizeMB",
      emailOptions.maxAttachmentSizeMB.toString(),
    );
    formData.append("downloadHtml", emailOptions.downloadHtml.toString());
    formData.append(
      "includeAllRecipients",
      emailOptions.includeAllRecipients.toString(),
    );
  } else if (fromExtension === "pdf" && toExtension === "pdfa") {
    formData.append("outputFormat", pdfaOptions.outputFormat);
    formData.append("strict", String(!!pdfaOptions.strict));
  } else if (fromExtension === "pdf" && toExtension === "pdfua") {
    formData.append("profile", pdfUaOptions.profile);
    formData.append("language", pdfUaOptions.language);
    formData.append("overrideLanguage", String(pdfUaOptions.overrideLanguage));
    formData.append("embedFonts", String(pdfUaOptions.embedFonts));
    
    if (pdfUaOptions.title.trim()) {
      formData.append("title", pdfUaOptions.title.trim());
    }
    if (pdfUaOptions.altText.trim()) {
      formData.append("altText", pdfUaOptions.altText.trim());
    }
  } else if (fromExtension === "pdf" && toExtension === "pdfx") {
    
    formData.append("outputFormat", pdfxOptions?.outputFormat || "pdfx");
  } else if (fromExtension === "pdf" && toExtension === "csv") {
    formData.append("pageNumbers", "all");
  } else if (fromExtension === "pdf" && toExtension === "xlsx") {
    formData.append("pageNumbers", "all");
  } else if (fromExtension === "cbr" && toExtension === "pdf") {
    formData.append("optimizeForEbook", cbrOptions.optimizeForEbook.toString());
  } else if (fromExtension === "pdf" && toExtension === "cbr") {
    formData.append("dpi", pdfToCbrOptions.dpi.toString());
  } else if (fromExtension === "cbz" && toExtension === "pdf") {
    formData.append(
      "optimizeForEbook",
      (cbzOptions?.optimizeForEbook ?? false).toString(),
    );
  } else if (fromExtension === "pdf" && toExtension === "cbz") {
    formData.append("dpi", (cbzOutputOptions?.dpi ?? 150).toString());
  } else if (
    ["epub", "mobi", "azw3", "fb2"].includes(fromExtension) &&
    toExtension === "pdf"
  ) {
    formData.append(
      "embedAllFonts",
      (ebookOptions?.embedAllFonts ?? false).toString(),
    );
    formData.append(
      "includeTableOfContents",
      (ebookOptions?.includeTableOfContents ?? false).toString(),
    );
    formData.append(
      "includePageNumbers",
      (ebookOptions?.includePageNumbers ?? false).toString(),
    );
    formData.append(
      "optimizeForEbook",
      (ebookOptions?.optimizeForEbook ?? false).toString(),
    );
  } else if (
    fromExtension === "pdf" &&
    ["epub", "azw3"].includes(toExtension)
  ) {
    formData.append(
      "detectChapters",
      (epubOptions?.detectChapters ?? true).toString(),
    );
    formData.append(
      "targetDevice",
      epubOptions?.targetDevice ?? "TABLET_PHONE_IMAGES",
    );
    formData.append("outputFormat", toExtension === "azw3" ? "AZW3" : "EPUB");
  }

  return formData;
};

export const createFileFromResponse = (
  responseData: Blob,
  headers: Record<string, unknown>,
  originalFileName: string,
  targetExtension: string,
): File => {
  const [originalName] = splitFileName(originalFileName);

  if (["pdfa", "pdfx", "pdfua"].includes(targetExtension)) {
    targetExtension = "pdf";
  }

  const fallbackFilename = `${originalName}.${targetExtension}`;

  return createFileFromApiResponse(responseData, headers, fallbackFilename);
};

const withoutCrossFileAltText = (
  parameters: ConvertParameters,
  selectedFiles: File[],
): ConvertParameters =>
  selectedFiles.length > 1 && parameters.pdfUaOptions.altText
    ? {
        ...parameters,
        pdfUaOptions: { ...parameters.pdfUaOptions, altText: "" },
      }
    : parameters;

const rethrowWithServerReason = async (error: unknown): Promise<never> => {
  const reason = await serverErrorReason(error);
  if (reason && axios.isAxiosError(error)) {
    
    error.message = reason;
  }
  throw error;
};

export const convertProcessor = async (
  rawParameters: ConvertParameters,
  selectedFiles: File[],
): Promise<CustomProcessorResult> => {
  const parameters = withoutCrossFileAltText(rawParameters, selectedFiles);
  const processedFiles: File[] = [];
  let firstFailure: unknown;

  const actualToExtension =
    parameters.toExtension === "pdfx" ? "pdfa" : parameters.toExtension;
  let endpoint = getEndpointUrl(parameters.fromExtension, actualToExtension);

  if (!endpoint) {
    throw new Error("Unsupported conversion format");
  }
  
  let requestConfig = {
    responseType: "blob" as const,
    endpointName: getEndpointName(parameters.fromExtension, actualToExtension),
  };

  const isSeparateProcessing = shouldProcessFilesSeparately(selectedFiles, {
    ...parameters,
    toExtension: actualToExtension, // Use the mapped extension for decision logic
  });

  if (isSeparateProcessing || parameters.fromExtension === "any") {
    
    for (const file of selectedFiles) {
      try {
        const fileParameters = parametersForFile(parameters, file);
        if (
          fileParameters.fromExtension === "pdf" &&
          actualToExtension === "pdf"
        ) {
          processedFiles.push(file);
          continue;
        }
        endpoint = getEndpointUrl(
          fileParameters.fromExtension,
          actualToExtension,
        );
        requestConfig = {
          ...requestConfig,
          endpointName: getEndpointName(
            fileParameters.fromExtension,
            actualToExtension,
          ),
        };
        const formData = buildConvertFormData(parameters, [file]);
        const response = await apiClient
          .post(endpoint, formData, requestConfig)
          .catch(rethrowWithServerReason);

        const convertedFile = createFileFromResponse(
          response.data,
          response.headers,
          file.name,
          actualToExtension === "pdfa" ? "pdfx" : parameters.toExtension,
        );

        processedFiles.push(convertedFile);
      } catch (error) {
        firstFailure ??= error;
        console.warn(`Failed to convert file ${file.name}:`, error);
      }
    }
    if (processedFiles.length === 0 && firstFailure !== undefined) {
      throw firstFailure;
    }
  } else {
    
    const formData = buildConvertFormData(parameters, selectedFiles);
    const response = await apiClient
      .post(endpoint, formData, requestConfig)
      .catch(rethrowWithServerReason);

    const baseFilename =
      selectedFiles.length === 1 ? selectedFiles[0].name : "converted_files";

    const convertedFile = createFileFromResponse(
      response.data,
      response.headers,
      baseFilename,
      actualToExtension === "pdfa" ? "pdfx" : parameters.toExtension,
    );
    processedFiles.push(convertedFile);
  }

  const isCombiningMultiple = !isSeparateProcessing && selectedFiles.length > 1;

  return {
    files: processedFiles,
    consumedAllInputs: isCombiningMultiple,
  };
};

export const CONVERT_AUTOMATION_ENDPOINTS: readonly ToolEndpoint[] = Array.from(
  new Set(Object.values(CONVERSION_ENDPOINTS)),
).filter(isToolEndpoint);

export const convertEndpointFor = (
  fromExtension: string,
  toExtension: string,
): ToolEndpoint | undefined => {
  if (!fromExtension || !toExtension) return undefined;
  const actualTo = toExtension === "pdfx" ? "pdfa" : toExtension;
  const url = getEndpointUrl(fromExtension, actualTo);
  return url && isToolEndpoint(url) ? url : undefined;
};

export const convertToApiParams = (
  params: ConvertParameters,
): ToolApiParams[ToolEndpoint] => {
  const dummy = new File([], "input", { type: "application/octet-stream" });
  const formData = buildConvertFormData(params, [dummy]);
  const body: Record<string, string> = {
    fromExtension: params.fromExtension,
    toExtension: params.toExtension,
  };
  
  formData.forEach((value, key) => {
    if (typeof value === "string") body[key] = value;
  });
  return body;
};

type ConvertStepBody<E extends ToolEndpoint> = Partial<
  Record<keyof ToolApiParams[E], string>
>;

type ConvertOptionReaders = {
  [E in ToolEndpoint]?: (
    body: ConvertStepBody<E>,
    toExtension: string,
  ) => Partial<ConvertParameters>;
};

const asFlag = (value: string | undefined): boolean => value === "true";
const asInt = (value: string | undefined, fallback: number): number =>
  value !== undefined && value !== "" ? Number(value) : fallback;
const asEnum = <T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T => (allowed.includes(value as T) ? (value as T) : fallback);

const COLOR_TYPE_VALUES = [
  COLOR_TYPES.COLOR,
  COLOR_TYPES.GRAYSCALE,
  COLOR_TYPES.BLACK_WHITE,
] as const;
const OUTPUT_OPTION_VALUES = [
  OUTPUT_OPTIONS.SINGLE,
  OUTPUT_OPTIONS.MULTIPLE,
] as const;
const FIT_OPTION_VALUES = [
  FIT_OPTIONS.FIT_PAGE,
  FIT_OPTIONS.MAINTAIN_ASPECT,
  FIT_OPTIONS.FILL_PAGE,
] as const;

const CONVERT_OPTION_READERS: ConvertOptionReaders = {
  "/api/v1/convert/pdf/img": (body) => ({
    imageOptions: {
      ...defaultParameters.imageOptions,
      colorType: asEnum(
        body.colorType,
        COLOR_TYPE_VALUES,
        defaultParameters.imageOptions.colorType,
      ),
      dpi: asInt(body.dpi, defaultParameters.imageOptions.dpi),
      singleOrMultiple: asEnum(
        body.singleOrMultiple,
        OUTPUT_OPTION_VALUES,
        defaultParameters.imageOptions.singleOrMultiple,
      ),
    },
  }),
  "/api/v1/convert/img/pdf": (body) => ({
    imageOptions: {
      ...defaultParameters.imageOptions,
      fitOption: asEnum(
        body.fitOption,
        FIT_OPTION_VALUES,
        defaultParameters.imageOptions.fitOption,
      ),
      colorType: asEnum(
        body.colorType,
        COLOR_TYPE_VALUES,
        defaultParameters.imageOptions.colorType,
      ),
      autoRotate: asFlag(body.autoRotate),
    },
  }),
  "/api/v1/convert/svg/pdf": (body) => ({
    imageOptions: {
      ...defaultParameters.imageOptions,
      combineImages: asFlag(body.combineIntoSinglePdf),
    },
  }),
  "/api/v1/convert/html/pdf": (body) => ({
    htmlOptions: {
      zoomLevel: asInt(body.zoom, defaultParameters.htmlOptions.zoomLevel),
    },
  }),
  "/api/v1/convert/eml/pdf": (body) => ({
    emailOptions: {
      includeAttachments: asFlag(body.includeAttachments),
      maxAttachmentSizeMB: asInt(
        body.maxAttachmentSizeMB,
        defaultParameters.emailOptions.maxAttachmentSizeMB,
      ),
      downloadHtml: asFlag(body.downloadHtml),
      includeAllRecipients: asFlag(body.includeAllRecipients),
    },
  }),
  "/api/v1/convert/pdf/pdfa": (body, toExtension) =>
    toExtension === "pdfx"
      ? {
          pdfxOptions: {
            outputFormat:
              body.outputFormat ?? defaultParameters.pdfxOptions.outputFormat,
          },
        }
      : {
          pdfaOptions: {
            outputFormat:
              body.outputFormat ?? defaultParameters.pdfaOptions.outputFormat,
            strict: asFlag(body.strict),
          },
        },
  "/api/v1/convert/pdf/ua": (body) => ({
    pdfUaOptions: {
      profile: body.profile ?? defaultParameters.pdfUaOptions.profile,
      language: body.language ?? defaultParameters.pdfUaOptions.language,
      overrideLanguage: asFlag(body.overrideLanguage),
      title: body.title ?? defaultParameters.pdfUaOptions.title,
      
      embedFonts:
        body.embedFonts !== undefined ? asFlag(body.embedFonts) : true,
      altText: body.altText ?? defaultParameters.pdfUaOptions.altText,
    },
  }),
  "/api/v1/convert/cbr/pdf": (body) => ({
    cbrOptions: { optimizeForEbook: asFlag(body.optimizeForEbook) },
  }),
  "/api/v1/convert/pdf/cbr": (body) => ({
    pdfToCbrOptions: {
      dpi: asInt(body.dpi, defaultParameters.pdfToCbrOptions.dpi),
    },
  }),
  "/api/v1/convert/cbz/pdf": (body) => ({
    cbzOptions: { optimizeForEbook: asFlag(body.optimizeForEbook) },
  }),
  "/api/v1/convert/pdf/cbz": (body) => ({
    cbzOutputOptions: {
      dpi: asInt(body.dpi, defaultParameters.cbzOutputOptions.dpi),
    },
  }),
  "/api/v1/convert/ebook/pdf": (body) => ({
    ebookOptions: {
      embedAllFonts: asFlag(body.embedAllFonts),
      includeTableOfContents: asFlag(body.includeTableOfContents),
      includePageNumbers: asFlag(body.includePageNumbers),
      optimizeForEbook: asFlag(body.optimizeForEbook),
    },
  }),
  "/api/v1/convert/pdf/epub": (body) => {
    const fallback = defaultParameters.epubOptions;
    return {
      epubOptions: {
        detectChapters:
          body.detectChapters !== undefined
            ? asFlag(body.detectChapters)
            : (fallback?.detectChapters ?? true),
        targetDevice:
          body.targetDevice ?? fallback?.targetDevice ?? "TABLET_PHONE_IMAGES",
        outputFormat: body.outputFormat ?? fallback?.outputFormat ?? "EPUB",
      },
    };
  },
};

export const convertFromApiParams = (
  apiParams: ToolApiParams[ToolEndpoint],
): Partial<ConvertParameters> => {
  const body = apiParams as unknown as Record<string, string | undefined>;
  const fromExtension = body.fromExtension ?? "";
  const toExtension = body.toExtension ?? "";
  const endpoint = convertEndpointFor(fromExtension, toExtension);

  const readOptions = endpoint ? CONVERT_OPTION_READERS[endpoint] : undefined;
  const officeChoice = parseOfficeEngineChoice(body.useCloudOfficeConvert);
  return {
    fromExtension,
    toExtension,
    ...(usesOfficeEngine(fromExtension, toExtension) &&
    officeChoice !== undefined
      ? { useCloudOfficeConvert: officeChoice }
      : {}),
    ...(readOptions ? readOptions(body, toExtension) : {}),
  };
};

export const convertOperationConfig = defineCustomTool({
  validateParams: validateConvertParameters,
  customProcessor: convertProcessor, // Can't use callback version here
  operationType: "convert",
  defaultParameters,
  endpoint: (params: ConvertParameters): string | undefined =>
    convertEndpointFor(params.fromExtension, params.toExtension),
  
  endpoints: CONVERT_AUTOMATION_ENDPOINTS,
  toApiParams: convertToApiParams,
  fromApiParams: convertFromApiParams,
});

export const useConvertOperation = (parameters?: ConvertParameters) => {
  const { t } = useTranslation();

  const currentEndpointName = useMemo(() => {
    if (!parameters?.fromExtension || !parameters?.toExtension)
      return undefined;

    const actualToExtension =
      parameters.toExtension === "pdfx" ? "pdfa" : parameters.toExtension;
    return getEndpointName(parameters.fromExtension, actualToExtension);
  }, [parameters?.fromExtension, parameters?.toExtension]);

  const willUseCloud = false;

  const customConvertProcessor = useCallback(
    async (
      parameters: ConvertParameters,
      selectedFiles: File[],
    ): Promise<CustomProcessorResult> => {
      return convertProcessor(parameters, selectedFiles);
    },
    [],
  );

  const operation = useToolOperation<ConvertParameters>({
    ...convertOperationConfig,
    customProcessor: customConvertProcessor, // Use instance-specific processor for translation support
    getErrorMessage: (error) => {
      const err = error as {
        response?: { data?: unknown };
        message?: string;
      };
      if (err.response?.data && typeof err.response.data === "string") {
        return err.response.data;
      }
      if (err.message) {
        return err.message;
      }
      return t(
        "convert.errorConversion",
        "An error occurred while converting the file.",
      );
    },
  });

  return {
    ...operation,
    willUseCloud,
  };
};
