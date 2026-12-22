

import { type ToolEndpoint } from "@editor/types/toolApiTypes";

export type ToolFormat =
  | "PDF"
  | "PDF_ENCRYPTED"
  | "IMAGE"
  | "ZIP"
  | "WORD"
  | "PPT"
  | "EXCEL"
  | "CSV"
  | "HTML"
  | "XML"
  | "JSON"
  | "TEXT"
  | "MARKDOWN"
  | "JAVASCRIPT"
  | "EBOOK"
  | "EMAIL"
  | "VIDEO"
  | "CBZ"
  | "CBR"
  | "ANY"
  | "NONE";

export const TOOL_FORMATS = [
  "PDF",
  "PDF_ENCRYPTED",
  "IMAGE",
  "ZIP",
  "WORD",
  "PPT",
  "EXCEL",
  "CSV",
  "HTML",
  "XML",
  "JSON",
  "TEXT",
  "MARKDOWN",
  "JAVASCRIPT",
  "EBOOK",
  "EMAIL",
  "VIDEO",
  "CBZ",
  "CBR",
  "ANY",
  "NONE",
] as const satisfies readonly ToolFormat[];

export const TOOL_FORMAT_EXTENSIONS = {
  PDF: ["pdf"],
  PDF_ENCRYPTED: ["pdf"],
  IMAGE: [
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "bmp",
    "tif",
    "tiff",
    "svg",
    "psd",
    "ai",
  ],
  ZIP: ["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "lz", "lzma", "z"],
  WORD: ["doc", "docx", "odt", "rtf"],
  PPT: ["ppt", "pptx", "odp"],
  EXCEL: ["xls", "xlsx", "ods"],
  CSV: ["csv"],
  HTML: ["html", "htm", "xhtml"],
  XML: ["xml", "xsd", "xsl"],
  JSON: ["json", "jsonl"],
  TEXT: ["txt", "text", "md", "markdown"],
  MARKDOWN: ["md", "markdown"],
  JAVASCRIPT: ["js", "jsx"],
  EBOOK: ["epub", "mobi", "azw3", "fb2", "txt", "docx"],
  EMAIL: ["eml", "msg"],
  VIDEO: ["mp4", "webm", "avi", "mov", "mkv"],
  CBZ: ["cbz"],
  CBR: ["cbr"],
  ANY: [],
  NONE: [],
} as const satisfies Record<ToolFormat, readonly string[]>;

export type ToolFormatExtension<F extends ToolFormat> =
  (typeof TOOL_FORMAT_EXTENSIONS)[F][number];

export type ToolArity = "SISO" | "SIMO" | "MISO" | "MIMO";

export interface ToolIOWhen {
  param: string;
  matches: string[];
  
  default?: string;
}

export interface ToolIOCase {
  when: ToolIOWhen[];
  produces: ToolFormat;
  arity: ToolArity;
}

export interface ToolIOSpec {
  accepts: ToolFormat[];
  
  inputExtensions?: string[];
  produces: ToolFormat;
  arity: ToolArity;
  cases?: ToolIOCase[];
}

export type ToolIOTable = Partial<Record<ToolEndpoint, ToolIOSpec>>;

export const TOOL_IO: ToolIOTable = {
  "/api/v1/ai/tools/classify-and-label": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/cbr/pdf": {
    accepts: ["CBR"],
    produces: "PDF",
    arity: "SISO",
    inputExtensions: ["cbr", "rar"],
  },
  "/api/v1/convert/cbz/pdf": {
    accepts: ["CBZ"],
    produces: "PDF",
    arity: "SISO",
    inputExtensions: ["cbz", "zip"],
  },
  "/api/v1/convert/ebook/pdf": {
    accepts: ["EBOOK"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/eml/pdf": {
    accepts: ["EMAIL"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/file/pdf": {
    accepts: ["ANY"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/html/pdf": {
    accepts: ["HTML", "ZIP"],
    produces: "PDF",
    arity: "SISO",
    inputExtensions: ["html", "zip"],
  },
  "/api/v1/convert/img/pdf": {
    accepts: ["IMAGE"],
    produces: "PDF",
    arity: "MISO",
    inputExtensions: [
      "bmp",
      "btf",
      "btiff",
      "cur",
      "emf",
      "gif",
      "ico",
      "j2c",
      "j2k",
      "jb2",
      "jbig2",
      "jp2",
      "jpc",
      "jpeg",
      "jpf",
      "jpg",
      "jpx",
      "pbm",
      "pcx",
      "pgm",
      "png",
      "ppm",
      "psb",
      "psd",
      "rle",
      "svg",
      "tf8",
      "tif",
      "tiff",
      "wbmp",
      "wbp",
      "webp",
      "wmf",
    ],
  },
  "/api/v1/convert/markdown/pdf": {
    accepts: ["MARKDOWN", "ZIP"],
    produces: "PDF",
    arity: "SISO",
    inputExtensions: ["md", "zip"],
  },
  "/api/v1/convert/pdf/cbr": {
    accepts: ["PDF"],
    produces: "CBR",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/cbz": {
    accepts: ["PDF"],
    produces: "CBZ",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/csv": {
    accepts: ["PDF"],
    produces: "CSV",
    arity: "SIMO",
  },
  "/api/v1/convert/pdf/epub": {
    accepts: ["PDF"],
    produces: "EBOOK",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/html": {
    accepts: ["PDF"],
    produces: "ZIP",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/img": {
    accepts: ["PDF"],
    produces: "IMAGE",
    arity: "SIMO",
    cases: [
      {
        when: [
          {
            param: "singleOrMultiple",
            matches: ["single"],
            default: "multiple",
          },
        ],
        produces: "IMAGE",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/convert/pdf/markdown": {
    accepts: ["PDF"],
    produces: "MARKDOWN",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/pdfa": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/presentation": {
    accepts: ["PDF"],
    produces: "PPT",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/text": {
    accepts: ["PDF"],
    produces: "TEXT",
    arity: "SISO",
    cases: [
      {
        when: [{ param: "outputFormat", matches: ["rtf"] }],
        produces: "WORD",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/convert/pdf/ua": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/word": {
    accepts: ["PDF"],
    produces: "WORD",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/xlsx": {
    accepts: ["PDF"],
    produces: "EXCEL",
    arity: "SISO",
  },
  "/api/v1/convert/pdf/xml": {
    accepts: ["PDF"],
    produces: "XML",
    arity: "SISO",
  },
  "/api/v1/convert/svg/pdf": {
    accepts: ["IMAGE"],
    produces: "PDF",
    arity: "MIMO",
    inputExtensions: ["svg"],
    cases: [
      {
        when: [
          {
            param: "combineIntoSinglePdf",
            matches: ["true"],
            default: "false",
          },
        ],
        produces: "PDF",
        arity: "MISO",
      },
    ],
  },
  "/api/v1/convert/url/pdf": {
    accepts: ["NONE"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/docparse/ingest": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
    cases: [
      {
        when: [
          { param: "includeOriginal", matches: ["false"], default: "true" },
          { param: "exportMarkdown", matches: ["false"], default: "false" },
        ],
        produces: "JSON",
        arity: "SIMO",
      },
      {
        when: [
          { param: "includeOriginal", matches: ["false"], default: "true" },
          { param: "exportChunksJsonl", matches: ["false"], default: "false" },
        ],
        produces: "MARKDOWN",
        arity: "SIMO",
      },
      {
        when: [
          { param: "includeOriginal", matches: ["false"], default: "true" },
          { param: "exportMarkdown", matches: ["true"], default: "false" },
          { param: "exportChunksJsonl", matches: ["true"], default: "false" },
        ],
        produces: "ANY",
        arity: "SIMO",
      },
    ],
  },
  "/api/v1/filter/filter-contains-image": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/filter/filter-contains-text": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/filter/filter-file-size": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/filter/filter-page-count": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/filter/filter-page-rotation": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/filter/filter-page-size": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/form/form-detection/detect": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
    cases: [
      {
        when: [{ param: "applyToPdf", matches: ["false"] }],
        produces: "JSON",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/general/crop": { accepts: ["PDF"], produces: "PDF", arity: "SISO" },
  "/api/v1/general/edit-table-of-contents": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/extract-bookmarks": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
  "/api/v1/general/merge-pdfs": {
    accepts: ["PDF", "IMAGE"],
    produces: "PDF",
    arity: "MISO",
    inputExtensions: [
      "pdf",
      "png",
      "jpg",
      "jpeg",
      "gif",
      "bmp",
      "tif",
      "tiff",
      "webp",
      "svg",
      "psd",
    ],
  },
  "/api/v1/general/multi-page-layout": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/overlay-pdfs": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "MISO",
  },
  "/api/v1/general/pdf-to-single-page": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/rearrange-pages": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/remove-image-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/remove-pages": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/rotate-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/scale-pages": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/general/split-by-size-or-count": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/general/split-for-poster-print": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/general/split-pages": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/general/split-pdf-by-chapters": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/general/split-pdf-by-sections": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/integration/external-api-call": {
    accepts: ["ANY"],
    produces: "ANY",
    arity: "SISO",
  },
  "/api/v1/integration/purview-apply-label": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/integration/purview-read-label": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/add-attachments": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/add-comments": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/add-image": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/add-page-numbers": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/add-stamp": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/auto-rename": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/auto-rotate-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
    cases: [
      {
        when: [{ param: "dryRun", matches: ["true"], default: "false" }],
        produces: "JSON",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/misc/auto-split-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/misc/batch-process-attachments": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/compress-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/create-portfolio": {
    accepts: ["ANY"],
    produces: "PDF",
    arity: "MISO",
  },
  "/api/v1/misc/decompress-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/delete-attachment": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/extract-attachments": {
    accepts: ["PDF"],
    produces: "ZIP",
    arity: "SISO",
  },
  "/api/v1/misc/extract-image-scans": {
    accepts: ["PDF", "IMAGE"],
    produces: "IMAGE",
    arity: "SIMO",
    inputExtensions: [
      "pdf",
      "bmp",
      "dib",
      "gif",
      "jpeg",
      "jpg",
      "jpe",
      "jp2",
      "png",
      "webp",
      "avif",
      "pbm",
      "pgm",
      "ppm",
      "pxm",
      "pnm",
      "pfm",
      "sr",
      "ras",
      "tiff",
      "tif",
      "hdr",
      "pic",
    ],
  },
  "/api/v1/misc/extract-images": {
    accepts: ["PDF"],
    produces: "IMAGE",
    arity: "SIMO",
  },
  "/api/v1/misc/extract-single-attachment": {
    accepts: ["PDF"],
    produces: "ANY",
    arity: "SISO",
  },
  "/api/v1/misc/flatten": { accepts: ["PDF"], produces: "PDF", arity: "SISO" },
  "/api/v1/misc/flatten-portfolio": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/list-attachments": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
  "/api/v1/misc/ocr-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
    cases: [
      {
        when: [{ param: "sidecar", matches: ["true"], default: "false" }],
        produces: "ZIP",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/misc/remove-blanks": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SIMO",
  },
  "/api/v1/misc/rename-attachment": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/repair": { accepts: ["PDF"], produces: "PDF", arity: "SISO" },
  "/api/v1/misc/replace-invert-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/scanner-effect": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/show-javascript": {
    accepts: ["PDF"],
    produces: "JAVASCRIPT",
    arity: "SISO",
  },
  "/api/v1/misc/unlock-pdf-forms": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/misc/update-metadata": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/accessibility-report": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
  "/api/v1/security/add-password": {
    accepts: ["PDF", "PDF_ENCRYPTED"],
    produces: "PDF_ENCRYPTED",
    arity: "SISO",
    cases: [
      {
        when: [
          { param: "password", matches: [""], default: "" },
          { param: "ownerPassword", matches: [""], default: "" },
          { param: "preserveExisting", matches: ["false"], default: "false" },
        ],
        produces: "PDF",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/security/add-watermark": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/auto-redact": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/cert-sign": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/get-info-on-pdf": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
  "/api/v1/security/redact": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/redact-execute": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/remove-cert-sign": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/remove-password": {
    accepts: ["PDF", "PDF_ENCRYPTED"],
    produces: "PDF",
    arity: "SISO",
    cases: [
      {
        when: [{ param: "password", matches: [""], default: "" }],
        produces: "ANY",
        arity: "SISO",
      },
    ],
  },
  "/api/v1/security/sanitize-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/timestamp-pdf": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/validate-compliance": {
    accepts: ["PDF"],
    produces: "PDF",
    arity: "SISO",
  },
  "/api/v1/security/validate-signature": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
  "/api/v1/security/verify-pdf": {
    accepts: ["PDF"],
    produces: "JSON",
    arity: "SISO",
  },
};

export function toolIOFor(
  operation: string,
  table: ToolIOTable = TOOL_IO,
): ToolIOSpec | undefined {
  
  return Object.hasOwn(table, operation)
    ? table[operation as ToolEndpoint]
    : undefined;
}
