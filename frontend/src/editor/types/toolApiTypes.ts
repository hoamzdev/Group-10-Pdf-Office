

export interface AccessibilityReportRequest {
  
  profile?: "ua1" | "ua2";
}
export interface AddAttachmentRequest {
  
  attachments: File[];
  
  convertToPdfA3b?: boolean;
}
export interface AddCommentsRequest {
  
  comments: string;
}
export interface AddPageNumbersRequest {
  
  customMargin?: "small" | "medium" | "large" | "x-large";
  
  customText?: string;
  
  fontColor?: string;
  
  fontSize?: number;
  
  fontType: "helvetica" | "courier" | "times";
  
  pageNumbers?: string;
  
  pagesToNumber?: string;
  
  position?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  
  startingNumber?: number;
  
  zeroPad?: number;
}
export interface AddPasswordRequest {
  
  keyLength?: 40 | 128 | 256;
  
  ownerPassword?: string;
  
  password?: string;
  
  preserveExisting?: boolean;
  
  preventAssembly?: boolean;
  
  preventExtractContent?: boolean;
  
  preventExtractForAccessibility?: boolean;
  
  preventFillInForm?: boolean;
  
  preventModify?: boolean;
  
  preventModifyAnnotations?: boolean;
  
  preventPrinting?: boolean;
  
  preventPrintingFaithful?: boolean;
  
  sourcePassword?: string;
}
export interface AddStampRequest {
  
  alphabet?: "roman" | "arabic" | "japanese" | "korean" | "chinese" | "thai";
  
  customColor?: string;
  
  customMargin?: "small" | "medium" | "large" | "x-large";
  
  fontSize?: number;
  
  opacity?: number;
  
  overrideX?: number;
  
  overrideY?: number;
  
  pageNumbers?: string;
  
  position?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  
  rotation?: number;
  stampImage?: File;
  
  stampText?: string;
  
  stampType?: "text" | "image" | "qr";
}
export interface AddWatermarkRequest {
  
  alphabet?: "roman" | "arabic" | "japanese" | "korean" | "chinese" | "thai";
  
  convertPDFToImage?: boolean;
  
  customColor?: string;
  
  fontSize?: number;
  
  heightSpacer?: number;
  
  opacity?: number;
  
  rotation?: number;
  watermarkImage?: File;
  
  watermarkText?: string;
  
  watermarkType?: "text" | "image";
  
  widthSpacer?: number;
}
export interface AiToolsClassifyAndLabelRequest {
  reclassify?: boolean;
}
export interface AutoRotatePdfRequest {
  
  confidenceThreshold?: number;
  
  detectionMode?: "auto" | "text" | "osd";
  
  dryRun?: boolean;
  
  inferUndetected?: boolean;
  
  pageRotations?: PageRotation[];
}

export interface PageRotation {
  
  pageNumber: number;
  
  rotation: number;
}
export interface AutoSplitPdfRequest {
  
  duplexMode?: boolean;
}
export interface BatchAttachmentRequest {
  attachments?: File[];
  convertToPdfA3b?: boolean;
  opsJson?: string;
}
export interface ContainsTextRequest {
  
  pageNumbers?: string;
  
  text: string;
}
export interface ConvertCbrToPdfRequest {
  
  optimizeForEbook?: boolean;
}
export interface ConvertCbzToPdfRequest {
  
  optimizeForEbook?: boolean;
}
export interface ConvertEbookToPdfRequest {
  
  embedAllFonts?: true | false;
  
  includePageNumbers?: true | false;
  
  includeTableOfContents?: true | false;
  
  optimizeForEbook?: true | false;
  
  useCloudOfficeConvert?: boolean;
}
export interface ConvertPdfHtmlRequest {
  useCloudOfficeConvert?: boolean;
}
export interface ConvertPdfMarkdownRequest {
  useCloudOfficeConvert?: boolean;
}
export interface ConvertPdfToCbrRequest {
  
  dpi: number;
}
export interface ConvertPdfToCbzRequest {
  
  dpi: number;
}
export interface ConvertPdfToEpubRequest {
  
  detectChapters?: true | false;
  
  outputFormat?: "EPUB" | "AZW3";
  
  targetDevice?: "TABLET_PHONE_IMAGES" | "KINDLE_EINK_TEXT";
  
  useCloudOfficeConvert?: boolean;
}
export interface ConvertPdfXmlRequest {
  useCloudOfficeConvert?: boolean;
}
export interface ConvertToImageRequest {
  
  colorType?: "color" | "greyscale" | "blackwhite";
  
  dpi?: number;
  
  imageFormat?: "png" | "jpeg" | "jpg" | "gif" | "webp";
  
  includeAnnotations?: boolean;
  
  pageNumbers?: string;
  
  singleOrMultiple?: "single" | "multiple";
}
export interface ConvertToPdfRequest {
  
  autoRotate?: boolean;
  
  colorType?: "color" | "greyscale" | "blackwhite";
  
  fitOption?:
    | "fillPage"
    | "fitDocumentToImage"
    | "fitDocumentToPage"
    | "maintainAspectRatio";
}
export interface CreatePortfolioRequest {
  
  coverTitle?: string;
  
  files: File[];
}
export interface CropPdfForm {
  
  autoCrop?: boolean;
  
  height?: number;
  
  pageNumbers?: string;
  
  removeDataOutsideCrop?: boolean;
  
  width?: number;
  
  x?: number;
  
  y?: number;
}
export interface DeleteAttachmentRequest {
  
  attachmentName: string;
}
export interface EditTableOfContentsRequest {
  
  bookmarkData?: string;
  
  replaceExisting?: boolean;
}
export interface EmlToPdfRequest {
  
  downloadHtml?: boolean;
  
  includeAllRecipients?: boolean;
  
  includeAttachments?: boolean;
  
  maxAttachmentSizeMB?: number;
  
  useCloudOfficeConvert?: boolean;
}
export type ExtractAttachmentsRequest = Record<string, never>;
export interface ExtractHeaderRequest {
  
  useFirstTextAsFallback?: boolean;
}
export interface ExtractImageScansRequest {
  
  angleThreshold?: number;
  
  borderSize?: number;
  
  minArea?: number;
  
  minContourArea?: number;
  
  tolerance?: number;
}
export interface ExtractSingleAttachmentRequest {
  
  attachmentName: string;
}
export interface FileSizeRequest {
  
  comparator: "Greater" | "Equal" | "Less";
  
  fileSize?: number;
}
export type FlattenPortfolioRequest = Record<string, never>;
export interface FlattenRequest {
  
  flattenOnlyForms?: boolean;
  
  renderDpi?: number;
}
export interface FormFormDetectionDetectRequest {
  applyToPdf?: boolean;
  confThreshold?: number;
}
export type GeneralExtractBookmarksRequest = Record<string, never>;
export interface GeneralFile {
  useCloudOfficeConvert?: boolean;
}
export type GeneralPdfToSinglePageRequest = Record<string, never>;
export type GeneralRemoveImagePdfRequest = Record<string, never>;
export interface HTMLToPdfRequest {
  
  useCloudOfficeConvert?: boolean;
  
  zoom?: number;
}
export interface IngestApiRequest {
  
  chunkSize?: number;
  
  documentId?: string;
  
  exportChunksJsonl?: boolean;
  
  exportMarkdown?: boolean;
  
  includeOriginal?: boolean;
  
  index?: boolean;
  
  overlap?: number;
}
export interface IntegrationExternalApiCallRequest {
  bodyMode?: string;
  bodyTemplate?: string;
  connectionId: string;
  fields?: string;
  fileFieldName?: string;
  headers?: string;
  includeContext?: boolean;
  includeFile?: boolean;
  method?: string;
  path?: string;
  requireTrue?: string;
  responseMode?: string;
  responseSelect?: string;
  resultUrlHeader?: string;
  resultUrlPath?: string;
}
export interface IntegrationPurviewApplyLabelRequest {
  connectionId: string;
  contentBits?: number;
  labelId: string;
  labelName?: string;
  method?: string;
}
export interface IntegrationPurviewReadLabelRequest {
  connectionId: string;
}
export type ListAttachmentsRequest = Record<string, never>;
export interface ManualRedactPdfRequest {
  
  convertPDFToImage?: boolean;
  
  pageNumbers?: string;
  
  pageRedactionColor?: string;
  
  redactions: RedactionArea[];
}

export interface RedactionArea {
  
  color?: string;
  
  height?: number;
  
  page?: number;
  
  width?: number;
  
  x?: number;
  
  y?: number;
}
export interface MergeMultiplePagesRequest {
  
  addBorder?: boolean;
  
  arrangement?: "BY_ROWS" | "BY_COLUMNS";
  
  borderWidth?: number;
  
  bottomMargin?: number;
  
  cols?: number;
  
  innerMargin?: number;
  
  leftMargin?: number;
  
  mode?: "DEFAULT" | "CUSTOM";
  
  orientation?: "PORTRAIT" | "LANDSCAPE";
  
  pagesPerSheet?: 2 | 4 | 9 | 16;
  
  readingDirection?: "LTR" | "RTL";
  
  rightMargin?: number;
  
  rows?: number;
  
  topMargin?: number;
}
export interface MergePdfsRequest {
  
  clientFileIds?: string;
  fileOrder?: string;
  
  generateToc?: boolean;
  
  removeCertSign?: boolean;
  
  sortType?:
    | "orderProvided"
    | "byFileName"
    | "byDateModified"
    | "byDateCreated"
    | "byPDFTitle";
}
export interface MetadataRequest {
  
  allRequestParams?: {
    
    [k: string]: string | undefined;
  };
  
  author?: string;
  
  creationDate?: string;
  
  creator?: string;
  
  deleteAll?: boolean;
  
  keepOmitted?: boolean;
  
  keywords?: string;
  
  modificationDate?: string;
  
  producer?: string;
  
  subject?: string;
  
  title?: string;
  
  trapped?: "True" | "False" | "Unknown";
}
export type MiscDecompressPdfRequest = Record<string, never>;
export type MiscRepairRequest = Record<string, never>;
export type MiscShowJavascriptRequest = Record<string, never>;
export type MiscUnlockPdfFormsRequest = Record<string, never>;
export interface OptimizePdfRequest {
  
  expectedOutputSize?: string;
  
  grayscale?: boolean;
  
  lineArt?: boolean;
  
  lineArtEdgeLevel?: 1 | 2 | 3;
  
  lineArtThreshold?: number;
  
  linearize?: boolean;
  
  normalize?: boolean;
  
  optimizeLevel?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
}
export interface OverlayImageRequest {
  
  everyPage?: boolean;
  imageFile: File;
  
  x?: number;
  
  y?: number;
}
export interface OverlayPdfsRequest {
  
  counts?: number[];
  
  overlayFiles: File[];
  
  overlayMode:
    | "SequentialOverlay"
    | "InterleavedOverlay"
    | "FixedRepeatOverlay";
  
  overlayPosition: 0 | 1;
}
export interface PDFComparisonAndCount {
  
  comparator: "Greater" | "Equal" | "Less";
  
  pageCount?: number;
}
export interface PDFExtractImagesRequest {
  
  format?: "png" | "jpeg" | "gif";
}
export type PDFVerificationRequest = Record<string, never>;
export interface PDFWithPageNums {
  
  pageNumbers?: string;
}
export interface PageRotationRequest {
  
  comparator: "Greater" | "Equal" | "Less";
  
  rotation?: number;
}
export interface PageSizeRequest {
  
  comparator: "Greater" | "Equal" | "Less";
  
  standardPageSize?:
    | "A0"
    | "A1"
    | "A2"
    | "A3"
    | "A4"
    | "A5"
    | "A6"
    | "LETTER"
    | "LEGAL";
}
export interface PdfToPdfARequest {
  
  outputFormat:
    | "pdfa"
    | "pdfa-1"
    | "pdfa-2"
    | "pdfa-2b"
    | "pdfa-3"
    | "pdfa-3b"
    | "pdfa-1a"
    | "pdfa-2a"
    | "pdfa-3a"
    | "pdfx";
  
  pdfUa?: boolean;
  
  strict?: boolean;
  
  useCloudOfficeConvert?: boolean;
}
export interface PdfToPdfUaRequest {
  
  altText?: string;
  
  embedFonts?: boolean;
  
  existingTags?: "auto" | "keep" | "rebuild";
  
  figurePolicy?: "require-alt" | "mark-decorative";
  
  language?: string;
  
  overrideLanguage?: boolean;
  
  profile?: "ua1" | "ua2";
  
  title?: string;
}
export interface PdfToPresentationRequest {
  
  outputFormat: "ppt" | "pptx" | "odp";
  useCloudOfficeConvert?: boolean;
}
export interface PdfToTextOrRTFRequest {
  
  outputFormat: "rtf" | "txt";
  useCloudOfficeConvert?: boolean;
}
export interface PdfToWordRequest {
  
  outputFormat: "doc" | "docx" | "odt";
  useCloudOfficeConvert?: boolean;
}
export interface Pkcs11CertificatesRequest {
  libraryPath?: string;
  pin?: string;
  slot?: number;
}
export interface PosterPdfRequest {
  
  pageSize: "A4" | "Letter" | "A3" | "A5" | "Legal" | "Tabloid";
  
  rightToLeft?: boolean;
  
  xFactor?: number;
  
  yFactor?: number;
}
export interface ProcessPdfWithOcrRequest {
  
  clean?: boolean;
  
  cleanFinal?: boolean;
  
  deskew?: boolean;
  
  languages?: string[];
  
  ocrRenderType?: "hocr" | "sandwich";
  
  ocrType?: "skip-text" | "force-ocr" | "Normal";
  
  removeImagesAfter?: boolean;
  
  rotatePages?: boolean;
  
  sidecar?: boolean;
}
export interface RearrangePagesRequest {
  
  customMode?:
    | "CUSTOM"
    | "REVERSE_ORDER"
    | "DUPLEX_SORT"
    | "BOOKLET_SORT"
    | "SIDE_STITCH_BOOKLET_SORT"
    | "ODD_EVEN_SPLIT"
    | "ODD_EVEN_MERGE"
    | "REMOVE_FIRST"
    | "REMOVE_LAST"
    | "REMOVE_FIRST_AND_LAST"
    | "DUPLICATE";
  
  pageNumbers?: string;
}
export interface RedactExecuteRequest {
  
  imageBoxes?: ImageBox[];
  
  ranges?: TextRange[];
  
  redactImagePages?: number[];
  
  regexPatterns?: string[];
  style?: RedactStyle;
  
  textValues?: string[];
  
  wipePages?: number[];
}

export interface ImageBox {
  
  pageIndex: number;
  
  x1: number;
  
  x2: number;
  
  y1: number;
  
  y2: number;
}

export interface TextRange {
  
  endString: string;
  
  startString: string;
}

export interface RedactStyle {
  
  color?: string;
  
  convertToImage?: boolean;
  
  padding?: number;
  
  strategy?: "AUTO" | "OVERLAY_ONLY" | "IMAGE_FINALIZE";
}
export interface RedactPdfRequest {
  
  caseSensitive?: boolean;
  
  convertPDFToImage?: boolean;
  
  customPadding?: number;
  
  listOfText: string;
  
  redactColor?: string;
  
  useRegex?: boolean;
  
  wholeWordSearch?: boolean;
}
export interface RemoveBlankPagesRequest {
  includeBlankPages?: boolean;
  
  threshold?: number;
  
  whitePercent?: number;
}
export interface RemovePasswordRequest {
  
  ownerPassword?: string;
  
  password?: string;
  
  removeAll?: boolean;
  
  retainedOpeningPassword?: string;
  
  sourcePassword?: string;
}
export interface RenameAttachmentRequest {
  
  attachmentName: string;
  
  newName: string;
}
export interface ReplaceAndInvertColorRequest {
  
  backGroundColor?: string;
  
  highContrastColorCombination?:
    | "WHITE_TEXT_ON_BLACK"
    | "BLACK_TEXT_ON_WHITE"
    | "YELLOW_TEXT_ON_BLACK"
    | "GREEN_TEXT_ON_BLACK";
  
  replaceAndInvertOption?:
    | "HIGH_CONTRAST_COLOR"
    | "CUSTOM_COLOR"
    | "FULL_INVERSION"
    | "COLOR_SPACE_CONVERSION";
  
  textColor?: string;
}
export interface RotatePDFRequest {
  
  angle: 0 | 90 | 180 | 270;
}
export interface SanitizePdfRequest {
  
  removeEmbeddedFiles?: boolean;
  
  removeFonts?: boolean;
  
  removeJavaScript?: boolean;
  
  removeLinks?: boolean;
  
  removeMetadata?: boolean;
  
  removeXMPMetadata?: boolean;
}
export interface ScalePagesRequest {
  
  customHeight?: number;
  
  customUnit?: "mm" | "cm" | "in";
  
  customWidth?: number;
  
  orientation?: "PORTRAIT" | "LANDSCAPE";
  
  pageSize?:
    | "A0"
    | "A1"
    | "A2"
    | "A3"
    | "A4"
    | "A5"
    | "A6"
    | "LETTER"
    | "LEGAL"
    | "KEEP"
    | "CUSTOM";
  
  scaleFactor?: number;
}
export interface ScannerEffectRequest {
  
  advancedEnabled?: boolean;
  
  blur?: number;
  
  border?: number;
  
  brightness?: number;
  
  colorspace?: "grayscale" | "color";
  
  contrast?: number;
  
  noise?: number;
  
  quality: "low" | "medium" | "high";
  
  resolution?: number;
  
  rotate?: number;
  
  rotateVariance?: number;
  
  rotation: "none" | "slight" | "moderate" | "severe";
  rotationValue?: number;
  
  yellowish?: boolean;
}
export interface SecurityCertSignSessionsRequest {
  request?: WorkflowCreationRequest;
}
export interface WorkflowCreationRequest {
  documentName?: string;
  dueDate?: string;
  message?: string;
  ownerEmail?: string;
  participantEmails?: string[];
  participantUserIds?: number[];
  workflowMetadata?: string;
  workflowType?: "SIGNING" | "REVIEW" | "APPROVAL";
}
export interface SecurityCertSignValidateCertificateRequest {
  certFile?: File;
  certType: string;
  jksFile?: File;
  p12File?: File;
  password?: string;
  privateKeyFile?: File;
}
export type SecurityGetInfoOnPdfRequest = Record<string, never>;
export type SecurityRemoveCertSignRequest = Record<string, never>;
export type SecurityValidateComplianceRequest = Record<string, never>;
export interface SignPDFWithCertRequest {
  
  alias?: string;
  certFile?: File;
  
  certType:
    | "SERVER"
    | "PEM"
    | "PKCS12"
    | "PFX"
    | "JKS"
    | "WINDOWS_STORE"
    | "PKCS11";
  jksFile?: File;
  
  location?: string;
  
  name?: string;
  p12File?: File;
  
  pageNumber?: number;
  
  password?: string;
  
  pkcs11LibraryPath?: string;
  
  pkcs11Slot?: number;
  privateKeyFile?: File;
  
  reason?: string;
  
  showLogo?: boolean;
  
  showSignature?: boolean;
}
export interface SignatureValidationRequest {
  certFile?: File;
}
export interface SplitPagesRequest {
  
  pageNumbers?: string;
}
export interface SplitPdfByChaptersRequest {
  
  allowDuplicates?: boolean;
  
  bookmarkLevel?: number;
  
  includeMetadata?: boolean;
}
export interface SplitPdfBySectionsRequest {
  
  horizontalDivisions?: number;
  
  merge?: boolean;
  
  pageNumbers?: string;
  
  splitMode?:
    | "CUSTOM"
    | "SPLIT_ALL_EXCEPT_FIRST_AND_LAST"
    | "SPLIT_ALL_EXCEPT_FIRST"
    | "SPLIT_ALL_EXCEPT_LAST"
    | "SPLIT_ALL";
  
  verticalDivisions?: number;
}
export interface SplitPdfBySizeOrCountRequest {
  
  splitType?: 0 | 1 | 2;
  
  splitValue?: string;
}
export interface SvgToPdfRequest {
  
  combineIntoSinglePdf?: boolean;
}
export interface TimestampPdfRequest {
  
  tsaUrl?: string;
}
export interface UrlToPdfRequest {
  
  urlInput: string;
}

export type ToolEndpoint =
  | "/api/v1/ai/tools/classify-and-label"
  | "/api/v1/convert/cbr/pdf"
  | "/api/v1/convert/cbz/pdf"
  | "/api/v1/convert/ebook/pdf"
  | "/api/v1/convert/eml/pdf"
  | "/api/v1/convert/file/pdf"
  | "/api/v1/convert/html/pdf"
  | "/api/v1/convert/img/pdf"
  | "/api/v1/convert/markdown/pdf"
  | "/api/v1/convert/pdf/cbr"
  | "/api/v1/convert/pdf/cbz"
  | "/api/v1/convert/pdf/csv"
  | "/api/v1/convert/pdf/epub"
  | "/api/v1/convert/pdf/html"
  | "/api/v1/convert/pdf/img"
  | "/api/v1/convert/pdf/markdown"
  | "/api/v1/convert/pdf/pdfa"
  | "/api/v1/convert/pdf/presentation"
  | "/api/v1/convert/pdf/text"
  | "/api/v1/convert/pdf/ua"
  | "/api/v1/convert/pdf/word"
  | "/api/v1/convert/pdf/xlsx"
  | "/api/v1/convert/pdf/xml"
  | "/api/v1/convert/svg/pdf"
  | "/api/v1/convert/url/pdf"
  | "/api/v1/docparse/ingest"
  | "/api/v1/filter/filter-contains-image"
  | "/api/v1/filter/filter-contains-text"
  | "/api/v1/filter/filter-file-size"
  | "/api/v1/filter/filter-page-count"
  | "/api/v1/filter/filter-page-rotation"
  | "/api/v1/filter/filter-page-size"
  | "/api/v1/form/form-detection/detect"
  | "/api/v1/general/crop"
  | "/api/v1/general/edit-table-of-contents"
  | "/api/v1/general/extract-bookmarks"
  | "/api/v1/general/merge-pdfs"
  | "/api/v1/general/multi-page-layout"
  | "/api/v1/general/overlay-pdfs"
  | "/api/v1/general/pdf-to-single-page"
  | "/api/v1/general/rearrange-pages"
  | "/api/v1/general/remove-image-pdf"
  | "/api/v1/general/remove-pages"
  | "/api/v1/general/rotate-pdf"
  | "/api/v1/general/scale-pages"
  | "/api/v1/general/split-by-size-or-count"
  | "/api/v1/general/split-for-poster-print"
  | "/api/v1/general/split-pages"
  | "/api/v1/general/split-pdf-by-chapters"
  | "/api/v1/general/split-pdf-by-sections"
  | "/api/v1/integration/external-api-call"
  | "/api/v1/integration/purview-apply-label"
  | "/api/v1/integration/purview-read-label"
  | "/api/v1/misc/add-attachments"
  | "/api/v1/misc/add-comments"
  | "/api/v1/misc/add-image"
  | "/api/v1/misc/add-page-numbers"
  | "/api/v1/misc/add-stamp"
  | "/api/v1/misc/auto-rename"
  | "/api/v1/misc/auto-rotate-pdf"
  | "/api/v1/misc/auto-split-pdf"
  | "/api/v1/misc/batch-process-attachments"
  | "/api/v1/misc/compress-pdf"
  | "/api/v1/misc/create-portfolio"
  | "/api/v1/misc/decompress-pdf"
  | "/api/v1/misc/delete-attachment"
  | "/api/v1/misc/extract-attachments"
  | "/api/v1/misc/extract-image-scans"
  | "/api/v1/misc/extract-images"
  | "/api/v1/misc/extract-single-attachment"
  | "/api/v1/misc/flatten"
  | "/api/v1/misc/flatten-portfolio"
  | "/api/v1/misc/list-attachments"
  | "/api/v1/misc/ocr-pdf"
  | "/api/v1/misc/remove-blanks"
  | "/api/v1/misc/rename-attachment"
  | "/api/v1/misc/repair"
  | "/api/v1/misc/replace-invert-pdf"
  | "/api/v1/misc/scanner-effect"
  | "/api/v1/misc/show-javascript"
  | "/api/v1/misc/unlock-pdf-forms"
  | "/api/v1/misc/update-metadata"
  | "/api/v1/security/accessibility-report"
  | "/api/v1/security/add-password"
  | "/api/v1/security/add-watermark"
  | "/api/v1/security/auto-redact"
  | "/api/v1/security/cert-sign"
  | "/api/v1/security/cert-sign/hardware/pkcs11-certificates"
  | "/api/v1/security/cert-sign/sessions"
  | "/api/v1/security/cert-sign/validate-certificate"
  | "/api/v1/security/get-info-on-pdf"
  | "/api/v1/security/redact"
  | "/api/v1/security/redact-execute"
  | "/api/v1/security/remove-cert-sign"
  | "/api/v1/security/remove-password"
  | "/api/v1/security/sanitize-pdf"
  | "/api/v1/security/timestamp-pdf"
  | "/api/v1/security/validate-compliance"
  | "/api/v1/security/validate-signature"
  | "/api/v1/security/verify-pdf";

export interface ToolApiParams {
  "/api/v1/ai/tools/classify-and-label": AiToolsClassifyAndLabelRequest;
  "/api/v1/convert/cbr/pdf": ConvertCbrToPdfRequest;
  "/api/v1/convert/cbz/pdf": ConvertCbzToPdfRequest;
  "/api/v1/convert/ebook/pdf": ConvertEbookToPdfRequest;
  "/api/v1/convert/eml/pdf": EmlToPdfRequest;
  "/api/v1/convert/file/pdf": GeneralFile;
  "/api/v1/convert/html/pdf": HTMLToPdfRequest;
  "/api/v1/convert/img/pdf": ConvertToPdfRequest;
  "/api/v1/convert/markdown/pdf": GeneralFile;
  "/api/v1/convert/pdf/cbr": ConvertPdfToCbrRequest;
  "/api/v1/convert/pdf/cbz": ConvertPdfToCbzRequest;
  "/api/v1/convert/pdf/csv": PDFWithPageNums;
  "/api/v1/convert/pdf/epub": ConvertPdfToEpubRequest;
  "/api/v1/convert/pdf/html": ConvertPdfHtmlRequest;
  "/api/v1/convert/pdf/img": ConvertToImageRequest;
  "/api/v1/convert/pdf/markdown": ConvertPdfMarkdownRequest;
  "/api/v1/convert/pdf/pdfa": PdfToPdfARequest;
  "/api/v1/convert/pdf/presentation": PdfToPresentationRequest;
  "/api/v1/convert/pdf/text": PdfToTextOrRTFRequest;
  "/api/v1/convert/pdf/ua": PdfToPdfUaRequest;
  "/api/v1/convert/pdf/word": PdfToWordRequest;
  "/api/v1/convert/pdf/xlsx": PDFWithPageNums;
  "/api/v1/convert/pdf/xml": ConvertPdfXmlRequest;
  "/api/v1/convert/svg/pdf": SvgToPdfRequest;
  "/api/v1/convert/url/pdf": UrlToPdfRequest;
  "/api/v1/docparse/ingest": IngestApiRequest;
  "/api/v1/filter/filter-contains-image": PDFWithPageNums;
  "/api/v1/filter/filter-contains-text": ContainsTextRequest;
  "/api/v1/filter/filter-file-size": FileSizeRequest;
  "/api/v1/filter/filter-page-count": PDFComparisonAndCount;
  "/api/v1/filter/filter-page-rotation": PageRotationRequest;
  "/api/v1/filter/filter-page-size": PageSizeRequest;
  "/api/v1/form/form-detection/detect": FormFormDetectionDetectRequest;
  "/api/v1/general/crop": CropPdfForm;
  "/api/v1/general/edit-table-of-contents": EditTableOfContentsRequest;
  "/api/v1/general/extract-bookmarks": GeneralExtractBookmarksRequest;
  "/api/v1/general/merge-pdfs": MergePdfsRequest;
  "/api/v1/general/multi-page-layout": MergeMultiplePagesRequest;
  "/api/v1/general/overlay-pdfs": OverlayPdfsRequest;
  "/api/v1/general/pdf-to-single-page": GeneralPdfToSinglePageRequest;
  "/api/v1/general/rearrange-pages": RearrangePagesRequest;
  "/api/v1/general/remove-image-pdf": GeneralRemoveImagePdfRequest;
  "/api/v1/general/remove-pages": PDFWithPageNums;
  "/api/v1/general/rotate-pdf": RotatePDFRequest;
  "/api/v1/general/scale-pages": ScalePagesRequest;
  "/api/v1/general/split-by-size-or-count": SplitPdfBySizeOrCountRequest;
  "/api/v1/general/split-for-poster-print": PosterPdfRequest;
  "/api/v1/general/split-pages": SplitPagesRequest;
  "/api/v1/general/split-pdf-by-chapters": SplitPdfByChaptersRequest;
  "/api/v1/general/split-pdf-by-sections": SplitPdfBySectionsRequest;
  "/api/v1/integration/external-api-call": IntegrationExternalApiCallRequest;
  "/api/v1/integration/purview-apply-label": IntegrationPurviewApplyLabelRequest;
  "/api/v1/integration/purview-read-label": IntegrationPurviewReadLabelRequest;
  "/api/v1/misc/add-attachments": AddAttachmentRequest;
  "/api/v1/misc/add-comments": AddCommentsRequest;
  "/api/v1/misc/add-image": OverlayImageRequest;
  "/api/v1/misc/add-page-numbers": AddPageNumbersRequest;
  "/api/v1/misc/add-stamp": AddStampRequest;
  "/api/v1/misc/auto-rename": ExtractHeaderRequest;
  "/api/v1/misc/auto-rotate-pdf": AutoRotatePdfRequest;
  "/api/v1/misc/auto-split-pdf": AutoSplitPdfRequest;
  "/api/v1/misc/batch-process-attachments": BatchAttachmentRequest;
  "/api/v1/misc/compress-pdf": OptimizePdfRequest;
  "/api/v1/misc/create-portfolio": CreatePortfolioRequest;
  "/api/v1/misc/decompress-pdf": MiscDecompressPdfRequest;
  "/api/v1/misc/delete-attachment": DeleteAttachmentRequest;
  "/api/v1/misc/extract-attachments": ExtractAttachmentsRequest;
  "/api/v1/misc/extract-image-scans": ExtractImageScansRequest;
  "/api/v1/misc/extract-images": PDFExtractImagesRequest;
  "/api/v1/misc/extract-single-attachment": ExtractSingleAttachmentRequest;
  "/api/v1/misc/flatten": FlattenRequest;
  "/api/v1/misc/flatten-portfolio": FlattenPortfolioRequest;
  "/api/v1/misc/list-attachments": ListAttachmentsRequest;
  "/api/v1/misc/ocr-pdf": ProcessPdfWithOcrRequest;
  "/api/v1/misc/remove-blanks": RemoveBlankPagesRequest;
  "/api/v1/misc/rename-attachment": RenameAttachmentRequest;
  "/api/v1/misc/repair": MiscRepairRequest;
  "/api/v1/misc/replace-invert-pdf": ReplaceAndInvertColorRequest;
  "/api/v1/misc/scanner-effect": ScannerEffectRequest;
  "/api/v1/misc/show-javascript": MiscShowJavascriptRequest;
  "/api/v1/misc/unlock-pdf-forms": MiscUnlockPdfFormsRequest;
  "/api/v1/misc/update-metadata": MetadataRequest;
  "/api/v1/security/accessibility-report": AccessibilityReportRequest;
  "/api/v1/security/add-password": AddPasswordRequest;
  "/api/v1/security/add-watermark": AddWatermarkRequest;
  "/api/v1/security/auto-redact": RedactPdfRequest;
  "/api/v1/security/cert-sign": SignPDFWithCertRequest;
  "/api/v1/security/cert-sign/hardware/pkcs11-certificates": Pkcs11CertificatesRequest;
  "/api/v1/security/cert-sign/sessions": SecurityCertSignSessionsRequest;
  "/api/v1/security/cert-sign/validate-certificate": SecurityCertSignValidateCertificateRequest;
  "/api/v1/security/get-info-on-pdf": SecurityGetInfoOnPdfRequest;
  "/api/v1/security/redact": ManualRedactPdfRequest;
  "/api/v1/security/redact-execute": RedactExecuteRequest;
  "/api/v1/security/remove-cert-sign": SecurityRemoveCertSignRequest;
  "/api/v1/security/remove-password": RemovePasswordRequest;
  "/api/v1/security/sanitize-pdf": SanitizePdfRequest;
  "/api/v1/security/timestamp-pdf": TimestampPdfRequest;
  "/api/v1/security/validate-compliance": SecurityValidateComplianceRequest;
  "/api/v1/security/validate-signature": SignatureValidationRequest;
  "/api/v1/security/verify-pdf": PDFVerificationRequest;
}

export const TOOL_ENDPOINTS = [
  "/api/v1/ai/tools/classify-and-label",
  "/api/v1/convert/cbr/pdf",
  "/api/v1/convert/cbz/pdf",
  "/api/v1/convert/ebook/pdf",
  "/api/v1/convert/eml/pdf",
  "/api/v1/convert/file/pdf",
  "/api/v1/convert/html/pdf",
  "/api/v1/convert/img/pdf",
  "/api/v1/convert/markdown/pdf",
  "/api/v1/convert/pdf/cbr",
  "/api/v1/convert/pdf/cbz",
  "/api/v1/convert/pdf/csv",
  "/api/v1/convert/pdf/epub",
  "/api/v1/convert/pdf/html",
  "/api/v1/convert/pdf/img",
  "/api/v1/convert/pdf/markdown",
  "/api/v1/convert/pdf/pdfa",
  "/api/v1/convert/pdf/presentation",
  "/api/v1/convert/pdf/text",
  "/api/v1/convert/pdf/ua",
  "/api/v1/convert/pdf/word",
  "/api/v1/convert/pdf/xlsx",
  "/api/v1/convert/pdf/xml",
  "/api/v1/convert/svg/pdf",
  "/api/v1/convert/url/pdf",
  "/api/v1/docparse/ingest",
  "/api/v1/filter/filter-contains-image",
  "/api/v1/filter/filter-contains-text",
  "/api/v1/filter/filter-file-size",
  "/api/v1/filter/filter-page-count",
  "/api/v1/filter/filter-page-rotation",
  "/api/v1/filter/filter-page-size",
  "/api/v1/form/form-detection/detect",
  "/api/v1/general/crop",
  "/api/v1/general/edit-table-of-contents",
  "/api/v1/general/extract-bookmarks",
  "/api/v1/general/merge-pdfs",
  "/api/v1/general/multi-page-layout",
  "/api/v1/general/overlay-pdfs",
  "/api/v1/general/pdf-to-single-page",
  "/api/v1/general/rearrange-pages",
  "/api/v1/general/remove-image-pdf",
  "/api/v1/general/remove-pages",
  "/api/v1/general/rotate-pdf",
  "/api/v1/general/scale-pages",
  "/api/v1/general/split-by-size-or-count",
  "/api/v1/general/split-for-poster-print",
  "/api/v1/general/split-pages",
  "/api/v1/general/split-pdf-by-chapters",
  "/api/v1/general/split-pdf-by-sections",
  "/api/v1/integration/external-api-call",
  "/api/v1/integration/purview-apply-label",
  "/api/v1/integration/purview-read-label",
  "/api/v1/misc/add-attachments",
  "/api/v1/misc/add-comments",
  "/api/v1/misc/add-image",
  "/api/v1/misc/add-page-numbers",
  "/api/v1/misc/add-stamp",
  "/api/v1/misc/auto-rename",
  "/api/v1/misc/auto-rotate-pdf",
  "/api/v1/misc/auto-split-pdf",
  "/api/v1/misc/batch-process-attachments",
  "/api/v1/misc/compress-pdf",
  "/api/v1/misc/create-portfolio",
  "/api/v1/misc/decompress-pdf",
  "/api/v1/misc/delete-attachment",
  "/api/v1/misc/extract-attachments",
  "/api/v1/misc/extract-image-scans",
  "/api/v1/misc/extract-images",
  "/api/v1/misc/extract-single-attachment",
  "/api/v1/misc/flatten",
  "/api/v1/misc/flatten-portfolio",
  "/api/v1/misc/list-attachments",
  "/api/v1/misc/ocr-pdf",
  "/api/v1/misc/remove-blanks",
  "/api/v1/misc/rename-attachment",
  "/api/v1/misc/repair",
  "/api/v1/misc/replace-invert-pdf",
  "/api/v1/misc/scanner-effect",
  "/api/v1/misc/show-javascript",
  "/api/v1/misc/unlock-pdf-forms",
  "/api/v1/misc/update-metadata",
  "/api/v1/security/accessibility-report",
  "/api/v1/security/add-password",
  "/api/v1/security/add-watermark",
  "/api/v1/security/auto-redact",
  "/api/v1/security/cert-sign",
  "/api/v1/security/cert-sign/hardware/pkcs11-certificates",
  "/api/v1/security/cert-sign/sessions",
  "/api/v1/security/cert-sign/validate-certificate",
  "/api/v1/security/get-info-on-pdf",
  "/api/v1/security/redact",
  "/api/v1/security/redact-execute",
  "/api/v1/security/remove-cert-sign",
  "/api/v1/security/remove-password",
  "/api/v1/security/sanitize-pdf",
  "/api/v1/security/timestamp-pdf",
  "/api/v1/security/validate-compliance",
  "/api/v1/security/validate-signature",
  "/api/v1/security/verify-pdf",
] as const satisfies readonly ToolEndpoint[];

export const TOOL_FILE_FIELDS = {
  "/api/v1/general/overlay-pdfs": ["overlayFiles"],
  "/api/v1/misc/add-attachments": ["attachments"],
  "/api/v1/misc/add-image": ["imageFile"],
  "/api/v1/misc/add-stamp": ["stampImage"],
  "/api/v1/misc/batch-process-attachments": ["attachments"],
  "/api/v1/misc/create-portfolio": ["files"],
  "/api/v1/security/add-watermark": ["watermarkImage"],
  "/api/v1/security/cert-sign": [
    "privateKeyFile",
    "certFile",
    "p12File",
    "jksFile",
  ],
  "/api/v1/security/cert-sign/validate-certificate": [
    "p12File",
    "privateKeyFile",
    "certFile",
    "jksFile",
  ],
  "/api/v1/security/validate-signature": ["certFile"],
} as const satisfies Partial<Record<ToolEndpoint, readonly string[]>>;

export type ToolApiRequest = ToolApiParams[ToolEndpoint];
