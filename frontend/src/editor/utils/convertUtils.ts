import {
  CONVERSION_ENDPOINTS,
  ENDPOINT_NAMES,
  EXTENSION_TO_ENDPOINT,
  CONVERSION_MATRIX,
  TO_FORMAT_OPTIONS,
} from "@editor/constants/convertConstants";

export const getEndpointName = (
  fromExtension: string,
  toExtension: string,
): string => {
  if (!fromExtension || !toExtension) return "";

  let endpointKey = EXTENSION_TO_ENDPOINT[fromExtension]?.[toExtension];

  if (!endpointKey && toExtension === "pdf" && fromExtension !== "any") {
    endpointKey = EXTENSION_TO_ENDPOINT["any"]?.[toExtension];
  }

  return endpointKey || "";
};

const OFFICE_ENGINE_ENDPOINTS = [
  "pdf-to-word",
  "pdf-to-presentation",
  "pdf-to-text",
  "pdf-to-rtf",
  "pdf-to-xlsx",
  "pdf-to-html",
  "pdf-to-markdown",
  "pdf-to-xml",
  "pdf-to-epub",
  "pdf-to-pdfa",
  "html-to-pdf",
  "markdown-to-pdf",
  "ebook-to-pdf",
  "eml-to-pdf",
];

const OFFICE_EXTENSIONS = [
  "doc",
  "docx",
  "odt",
  "rtf",
  "txt",
  "xls",
  "xlsx",
  "ods",
  "csv",
  "ppt",
  "pptx",
  "odp",
  "docm",
  "dot",
  "dotx",
  "dotm",
  "ott",
  "fodt",
  "odm",
  "xlsm",
  "xlt",
  "xltx",
  "xltm",
  "xlsb",
  "ots",
  "fods",
  "tsv",
  "tab",
  "pptm",
  "pps",
  "ppsx",
  "ppsm",
  "pot",
  "potx",
  "potm",
  "otp",
  "fodp",
  "odg",
  "otg",
  "fodg",
  "xml",
  "sxw",
  "stw",
  "sxc",
  "stc",
  "sxi",
  "sti",
  "sxd",
  "std",
  "vsdx",
  "vsdm",
  "vssx",
  "vssm",
  "vstx",
  "vstm",
  "vsd",
  "vss",
  "vst",
  "vsw",
  "slk",
  "sylk",
  "dif",
  "dbf",
  "wk1",
  "wks",
  "wk3",
  "wk4",
  "123",
  "pages",
  "numbers",
  "key",
  "pub",
  "text",
  "log",
  "asc",
  "json",
  "html",
  "htm",
  "xhtml",
  "mobi",
  "azw3",
  "azw",
  "prc",
  "fb2",
  "fbz",
  "htmlz",
];

export const usesOfficeEngine = (
  _fromExtension: string,
  _toExtension: string,
): boolean => false;

export const parseOfficeEngineChoice = (
  value: unknown,
): boolean | undefined => {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
};

export const getEndpointUrl = (
  fromExtension: string,
  toExtension: string,
): string => {
  const endpointName = getEndpointName(fromExtension, toExtension);
  if (!endpointName) return "";

  for (const [key, endpoint] of Object.entries(CONVERSION_ENDPOINTS)) {
    if (ENDPOINT_NAMES[key as keyof typeof ENDPOINT_NAMES] === endpointName) {
      return endpoint;
    }
  }
  return "";
};

export const isConversionSupported = (
  fromExtension: string,
  toExtension: string,
): boolean => {
  return getEndpointName(fromExtension, toExtension) !== "";
};

export const isImageFormat = (extension: string): boolean => {
  return ["png", "jpg", "jpeg", "gif", "tiff", "tif", "bmp"].includes(
    extension.toLowerCase(),
  );
};

export const isSvgFormat = (extension: string): boolean => {
  return extension.toLowerCase() === "svg";
};

export const isWebFormat = (_extension: string): boolean => false;

export const isOfficeFormat = (extension: string): boolean => {
  return [
    "docx",
    "doc",
    "odt", // Word processors
    "xlsx",
    "xls",
    "ods", // Spreadsheets
    "pptx",
    "ppt",
    "odp", // Presentations
  ].includes(extension.toLowerCase());
};

export const getAvailableToExtensions = (
  fromExtension: string,
): Array<{ value: string; label: string; group: string }> => {
  if (!fromExtension) return [];

  if (fromExtension.startsWith("file-")) {
    
    const supportedExtensions = CONVERSION_MATRIX["any"] || [];
    return TO_FORMAT_OPTIONS.filter((option) =>
      supportedExtensions.includes(option.value),
    );
  }

  let supportedExtensions = CONVERSION_MATRIX[fromExtension] || [];

  if (supportedExtensions.length === 0 && fromExtension !== "any") {
    supportedExtensions = CONVERSION_MATRIX["any"] || [];
  }

  return TO_FORMAT_OPTIONS.filter((option) =>
    supportedExtensions.includes(option.value),
  );
};
