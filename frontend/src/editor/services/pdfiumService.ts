
import type { WrappedPdfiumModule, PdfiumModule } from "@embedpdf/pdfium";
import {
  pdfiumWasmModulePromise,
  startEagerWasmCompilation,
  pdfiumWasmUrl,
} from "@editor/services/wasmPrecompiler";
import { runPdfiumScan } from "@editor/services/pdfiumScanQueue";
import i18n from "i18next";

export interface ExtendedPdfiumRuntime {
  HEAPU8: Uint8Array;
  HEAPF32: Float32Array;
}

interface PdfiumModuleOverrides extends Partial<PdfiumModule> {
  locateFile?: (url: string, scriptDirectory?: string) => string;
  instantiateWasm?: (
    imports: WebAssembly.Imports,
    successCallback: (
      instance: WebAssembly.Instance,
      module: WebAssembly.Module,
    ) => void,
  ) => void;
}

const FPDF_FORMFIELD_UNKNOWN = 0;
const FPDF_FORMFIELD_PUSHBUTTON = 1;
const FPDF_FORMFIELD_CHECKBOX = 2;
const FPDF_FORMFIELD_RADIOBUTTON = 3;
const FPDF_FORMFIELD_COMBOBOX = 4;
const FPDF_FORMFIELD_LISTBOX = 5;
const FPDF_FORMFIELD_TEXTFIELD = 6;
const FPDF_FORMFIELD_SIGNATURE = 7;

export const PDF_FORM_FIELD_TYPE = {
  UNKNOWN: FPDF_FORMFIELD_UNKNOWN,
  PUSHBUTTON: FPDF_FORMFIELD_PUSHBUTTON,
  CHECKBOX: FPDF_FORMFIELD_CHECKBOX,
  RADIOBUTTON: FPDF_FORMFIELD_RADIOBUTTON,
  COMBOBOX: FPDF_FORMFIELD_COMBOBOX,
  LISTBOX: FPDF_FORMFIELD_LISTBOX,
  TEXTFIELD: FPDF_FORMFIELD_TEXTFIELD,
  SIGNATURE: FPDF_FORMFIELD_SIGNATURE,
} as const;
export type PDF_FORM_FIELD_TYPE =
  (typeof PDF_FORM_FIELD_TYPE)[keyof typeof PDF_FORM_FIELD_TYPE];

let _initPromise: Promise<WrappedPdfiumModule> | null = null;
let _module: WrappedPdfiumModule | null = null;

function wasmUrl(): string {
  return pdfiumWasmUrl;
}

async function initPdfiumModule(): Promise<WrappedPdfiumModule> {
  
  startEagerWasmCompilation();

  const overrides: PdfiumModuleOverrides = { locateFile: () => wasmUrl() };

  const [precompiled, { init }] = await Promise.all([
    pdfiumWasmModulePromise,
    import("@embedpdf/pdfium"),
  ]);

  let reportFailure: (error: unknown) => void = () => {};
  const instantiateFailed = new Promise<never>((_, reject) => {
    reportFailure = reject;
  });

  if (precompiled) {
    overrides.instantiateWasm = (
      imports: WebAssembly.Imports,
      successCallback: (
        instance: WebAssembly.Instance,
        module: WebAssembly.Module,
      ) => void,
    ) => {
      WebAssembly.instantiate(precompiled, imports)
        .then((instance) => successCallback(instance, precompiled))
        .catch(reportFailure);
    };
  }

  const m = await Promise.race([
    init(overrides as Partial<PdfiumModule>),
    instantiateFailed,
  ]);
  
  try {
    m.PDFiumExt_Init();
  } catch {
    /* already initialized */
  }
  _module = m;
  return m;
}

export async function getPdfiumModule(): Promise<WrappedPdfiumModule> {
  if (_module) return _module;
  if (!_initPromise) {
    _initPromise = initPdfiumModule().catch((error: unknown) => {

      _initPromise = null;
      throw error;
    });
  }
  return _initPromise;
}

export function resetPdfiumModule(): void {

  try {
    if (sharedDocument && sharedDocument.refs <= 0 && _module) {
      closeDocumentNow(_module, sharedDocument.docPtr);
    }
  } catch {
    // Module already unusable; dropping the references is the cleanup.
  }
  sharedDocument = null;
  sharedReleasePending = false;
  _module = null;
  _initPromise = null;
}

const _docDataPtrs = new Map<
  number,
  { module: WrappedPdfiumModule; ptr: number }
>();

export function readAnnotRectAdjusted(
  m: WrappedPdfiumModule,
  annotPtr: number,
  rectBuf: number,
): boolean {
  const ext = m.EPDFAnnot_GetRect;
  if (typeof ext === "function") {
    return ext(annotPtr, rectBuf);
  }
  return m.FPDFAnnot_GetRect(annotPtr, rectBuf);
}

export function parseRectToCss(
  m: WrappedPdfiumModule,
  rectBuf: number,
  pageHeight: number,
): { x: number; y: number; width: number; height: number } {
  const left = m.pdfium.getValue(rectBuf, "float");
  const top = m.pdfium.getValue(rectBuf + 4, "float"); 
  const right = m.pdfium.getValue(rectBuf + 8, "float");
  const bottom = m.pdfium.getValue(rectBuf + 12, "float"); 

  const pdfLeft = Math.min(left, right);
  const pdfTop = Math.max(top, bottom);
  const pdfWidth = Math.abs(right - left);
  const pdfHeight = Math.abs(top - bottom);

  return {
    x: pdfLeft,
    y: pageHeight - pdfTop, // flip: CSS y = pageHeight − PDF top
    width: pdfWidth,
    height: pdfHeight,
  };
}

interface PageBox {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

export function readEffectivePageBox(
  m: WrappedPdfiumModule,
  pagePtr: number,
): PageBox {
  const buf = m.pdfium.wasmExports.malloc(4 * 4); 

  const read = (): PageBox | null => {
    const l = m.pdfium.getValue(buf, "float");
    const b = m.pdfium.getValue(buf + 4, "float");
    const r = m.pdfium.getValue(buf + 8, "float");
    const t = m.pdfium.getValue(buf + 12, "float");
    const w = Math.abs(r - l);
    const h = Math.abs(t - b);
    if (w < 0.01 || h < 0.01) return null; 
    return {
      left: Math.min(l, r),
      bottom: Math.min(b, t),
      right: Math.max(l, r),
      top: Math.max(b, t),
    };
  };

  let result: PageBox | null = null;
  try {
    
    if (m.FPDFPage_GetCropBox(pagePtr, buf, buf + 4, buf + 8, buf + 12)) {
      result = read();
    }
    
    if (
      !result &&
      m.FPDFPage_GetMediaBox(pagePtr, buf, buf + 4, buf + 8, buf + 12)
    ) {
      result = read();
    }
  } catch {
    // If the API calls fail, fall through to dimension fallback
  }

  m.pdfium.wasmExports.free(buf);

  if (!result) {
    
    return {
      left: 0,
      bottom: 0,
      right: m.FPDF_GetPageWidthF(pagePtr),
      top: m.FPDF_GetPageHeightF(pagePtr),
    };
  }
  return result;
}

function copyToWasmHeap(
  m: WrappedPdfiumModule,
  bytes: Uint8Array,
  ptr: number,
): void {
  (m.pdfium as typeof m.pdfium & ExtendedPdfiumRuntime).HEAPU8.set(bytes, ptr);
}

function pdfiumOpenErrorMessage(err: number): string {
  switch (err) {
    case 1:
      return i18n.t(
        "error.pdfOpen.unknown",
        "Could not open the PDF (unknown error).",
      );
    case 2:
      return i18n.t(
        "error.pdfOpen.invalid",
        "This file is not a valid PDF or is corrupted.",
      );
    case 3:
      return i18n.t(
        "error.pdfOpen.corrupted",
        "The PDF file is corrupted and could not be read.",
      );
    case 4:
      return i18n.t(
        "error.pdfOpen.passwordProtected",
        "This PDF is password-protected.",
      );
    case 5:
      return i18n.t(
        "error.pdfOpen.unsupportedSecurity",
        "This PDF uses an unsupported security scheme.",
      );
    case 6:
      return i18n.t(
        "error.pdfOpen.pageLoadFailed",
        "A page in this PDF could not be loaded.",
      );
    default:
      return i18n.t(
        "error.pdfOpen.code",
        "Could not open the PDF (error {{code}}).",
        { code: err },
      );
  }
}

export const FPDF_ERR_PASSWORD = 4;

export class PdfiumOpenError extends Error {
  readonly code: number;
  constructor(code: number) {
    super(pdfiumOpenErrorMessage(code));
    this.name = "PdfiumOpenError";
    this.code = code;
  }
}

interface SharedDocument {
  bytes: ArrayBuffer | Uint8Array;
  docPtr: number;
  refs: number;
}
let sharedDocument: SharedDocument | null = null;
let sharedReleasePending = false;

function closeDocumentNow(m: WrappedPdfiumModule, docPtr: number): void {
  const entry = _docDataPtrs.get(docPtr);
  (entry?.module ?? m).FPDF_CloseDocument(docPtr);
  if (entry) {
    _docDataPtrs.delete(docPtr);
    entry.module.pdfium.wasmExports.free(entry.ptr);
  }
}

export async function openRawDocument(
  data: ArrayBuffer | Uint8Array,
  password?: string,
): Promise<number> {
  const m = await getPdfiumModule();

  if (!password && sharedDocument && sharedDocument.bytes === data) {
    sharedDocument.refs++;
    return sharedDocument.docPtr;
  }

  if (!password && sharedDocument && sharedDocument.refs <= 0) {
    closeDocumentNow(m, sharedDocument.docPtr);
    sharedDocument = null;
    sharedReleasePending = false;
  }

  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const len = bytes.length;
  const ptr = m.pdfium.wasmExports.malloc(len);
  
  if (!ptr) throw new Error("Unable to allocate memory for this PDF");
  copyToWasmHeap(m, bytes, ptr);

  const docPtr = m.FPDF_LoadMemDocument(ptr, len, password ?? "");
  if (!docPtr) {
    m.pdfium.wasmExports.free(ptr);
    throw new PdfiumOpenError(m.FPDF_GetLastError());
  }
  
  _docDataPtrs.set(docPtr, { module: m, ptr });

  if (!password && !sharedDocument) {

    sharedDocument = { bytes: data, docPtr, refs: 1 };
  }

  return docPtr;
}

export async function openRawDocumentSafe(
  data: ArrayBuffer | Uint8Array,
  password?: string,
): Promise<number> {
  return openRawDocument(data, password);
}

export async function closeRawDocument(docPtr: number): Promise<void> {
  const m = await getPdfiumModule();
  closeDocAndFreeBuffer(m, docPtr);
}

export function closeDocAndFreeBuffer(
  m: WrappedPdfiumModule,
  docPtr: number,
): void {
  if (sharedDocument && sharedDocument.docPtr === docPtr) {
    if (sharedDocument.refs > 0) {
      sharedDocument.refs--;
    }
    if (sharedDocument.refs === 0 && sharedReleasePending) {
      closeDocumentNow(m, docPtr);
      sharedDocument = null;
      sharedReleasePending = false;
      return;
    }

    return;
  }
  closeDocumentNow(m, docPtr);
}

export function releaseSharedDocument(): void {
  if (!sharedDocument) {
    sharedReleasePending = false;
    return;
  }
  if (sharedDocument.refs > 0) {
    sharedReleasePending = true;
    return;
  }
  const session = sharedDocument;
  sharedDocument = null;
  sharedReleasePending = false;
  if (_module) {
    closeDocumentNow(_module, session.docPtr);
  }
}

export function releaseSharedDocumentWhenIdle(): void {
  void runPdfiumScan(async () => releaseSharedDocument());
}

export async function getRawPageCount(docPtr: number): Promise<number> {
  const m = await getPdfiumModule();
  return m.FPDF_GetPageCount(docPtr);
}

export async function readRawFormType(
  data: ArrayBuffer | Uint8Array,
): Promise<number | null> {
  const m = await getPdfiumModule();
  if (typeof m.FPDF_GetFormType !== "function") return null;
  const docPtr = await openRawDocumentSafe(data);
  try {
    return m.FPDF_GetFormType(docPtr);
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export async function getRawPageSize(
  docPtr: number,
  pageIndex: number,
): Promise<{ width: number; height: number }> {
  const m = await getPdfiumModule();
  const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
  if (!pagePtr) throw new Error(`PDFium: failed to load page ${pageIndex}`);
  const width = m.FPDF_GetPageWidthF(pagePtr);
  const height = m.FPDF_GetPageHeightF(pagePtr);
  m.FPDF_ClosePage(pagePtr);
  return { width, height };
}

export function readUtf16(
  m: WrappedPdfiumModule,
  ptr: number,
  byteLen: number,
): string {
  if (byteLen <= 2 || !ptr) return "";
  return m.pdfium.UTF16ToString(ptr);
}

export function writeUtf16(m: WrappedPdfiumModule, str: string): number {
  
  const byteLen = (str.length + 1) * 2;
  const ptr = m.pdfium.wasmExports.malloc(byteLen);
  m.pdfium.stringToUTF16(str, ptr, byteLen);
  return ptr;
}

export interface PdfiumFormField {
  name: string;
  type: PDF_FORM_FIELD_TYPE;
  value: string;
  isChecked: boolean;
  isReadOnly: boolean;
  isRequired: boolean;
  
  flags: number;
  options: Array<{ label: string; isSelected: boolean }>;
  widgets: PdfiumWidgetRect[];
  tooltip?: string | null;
}

export interface PdfiumWidgetRect {
  pageIndex: number;
  x: number; 
  y: number;
  width: number;
  height: number;
  exportValue?: string;
  fontSize?: number;
  
  isChecked?: boolean;
}

export async function extractFormFields(
  data: ArrayBuffer | Uint8Array,
  password?: string,
  pageIndices?: number[],
): Promise<PdfiumFormField[]> {
  const m = await getPdfiumModule();
  let docPtr: number;
  try {
    docPtr = await openRawDocumentSafe(data, password);
  } catch (err) {
    console.error("[extractFormFields] openRawDocumentSafe failed:", err);
    if (err instanceof WebAssembly.RuntimeError) resetPdfiumModule();
    throw err;
  }

  try {
    
    const formInfoPtr = m.PDFiumExt_OpenFormFillInfo();
    const formEnvPtr = m.PDFiumExt_InitFormFillEnvironment(docPtr, formInfoPtr);

    const pageCount = m.FPDF_GetPageCount(docPtr);
    console.debug(
      "[extractFormFields] docPtr=%d formEnvPtr=%d pageCount=%d dataSize=%d",
      docPtr,
      formEnvPtr,
      pageCount,
      data instanceof Uint8Array ? data.length : data.byteLength,
    );
    
    const fieldMap = new Map<string, PdfiumFormField>();

    const targetPages: number[] = [];
    if (Array.isArray(pageIndices) && pageIndices.length > 0) {
      for (const idx of pageIndices) {
        if (idx >= 0 && idx < pageCount) targetPages.push(idx);
      }
    } else {
      for (let i = 0; i < pageCount; i++) targetPages.push(i);
    }

    for (const pageIdx of targetPages) {
      let pagePtr: number;
      try {
        pagePtr = m.FPDF_LoadPage(docPtr, pageIdx);
      } catch (err) {
        console.warn(
          "[extractFormFields] FPDF_LoadPage crashed for page",
          pageIdx,
          err,
        );
        if (err instanceof WebAssembly.RuntimeError) {
          resetPdfiumModule();
          throw err;
        }
        continue;
      }
      if (!pagePtr) {
        console.warn(
          "[extractFormFields] FPDF_LoadPage returned 0 for page",
          pageIdx,
        );
        continue;
      }

      if (formEnvPtr) {
        try {
          m.FORM_OnAfterLoadPage(pagePtr, formEnvPtr);
        } catch (err) {
          console.warn(
            "[extractFormFields] FORM_OnAfterLoadPage crashed for page",
            pageIdx,
            err,
          );
        }
      }

      const pageBox = readEffectivePageBox(m, pagePtr);
      const cropWidth = pageBox.right - pageBox.left;
      const cropHeight = pageBox.top - pageBox.bottom;
      const annotCount = m.FPDFPage_GetAnnotCount(pagePtr);

      if (pageIdx === 0) {
        console.debug(
          "[extractFormFields] page 0 box: left=%.2f bottom=%.2f right=%.2f top=%.2f  cropW=%.2f cropH=%.2f  FPDF_H=%.2f",
          pageBox.left,
          pageBox.bottom,
          pageBox.right,
          pageBox.top,
          cropWidth,
          cropHeight,
          m.FPDF_GetPageHeightF(pagePtr),
        );
      }

      for (let annotIdx = 0; annotIdx < annotCount; annotIdx++) {
        try {
          this_extractAnnotation(
            m,
            formEnvPtr,
            pagePtr,
            pageIdx,
            pageBox,
            cropWidth,
            cropHeight,
            annotIdx,
            fieldMap,
          );
        } catch (annotErr) {
          console.warn(
            "[extractFormFields] Annotation %d on page %d crashed:",
            annotIdx,
            pageIdx,
            annotErr,
          );
        }
      }

      if (formEnvPtr) {
        try {
          m.FORM_OnBeforeClosePage(pagePtr, formEnvPtr);
        } catch {
          /* best-effort */
        }
      }
      try {
        m.FPDF_ClosePage(pagePtr);
      } catch {
        /* best-effort */
      }
    }

    if (formEnvPtr) {
      try {
        m.PDFiumExt_ExitFormFillEnvironment(formEnvPtr);
      } catch {
        /* */
      }
    }
    if (formInfoPtr) {
      try {
        m.PDFiumExt_CloseFormFillInfo(formInfoPtr);
      } catch {
        /* */
      }
    }

    console.debug("[extractFormFields] Extracted %d fields", fieldMap.size);
    return Array.from(fieldMap.values());
  } catch (err) {
    if (err instanceof WebAssembly.RuntimeError) {
      console.error(
        "[extractFormFields] WASM RuntimeError — resetting module:",
        err,
      );
      resetPdfiumModule();
    }
    throw err;
  } finally {
    try {
      closeDocAndFreeBuffer(m, docPtr);
    } catch {
      /* best-effort */
    }
  }
}

function this_extractAnnotation(
  m: WrappedPdfiumModule,
  formEnvPtr: number,
  pagePtr: number,
  pageIdx: number,
  pageBox: PageBox,
  _cropWidth: number,
  cropHeight: number,
  annotIdx: number,
  fieldMap: Map<string, PdfiumFormField>,
): void {
  const annotPtr = m.FPDFPage_GetAnnot(pagePtr, annotIdx);
  if (!annotPtr) return;

  try {
    const subtype = m.FPDFAnnot_GetSubtype(annotPtr);
    
    if (subtype !== 20) return;

    const fieldType = formEnvPtr
      ? m.FPDFAnnot_GetFormFieldType(formEnvPtr, annotPtr)
      : 0;

    const nameLen = formEnvPtr
      ? m.FPDFAnnot_GetFormFieldName(formEnvPtr, annotPtr, 0, 0)
      : 0;
    let fieldName = "";
    if (nameLen > 0) {
      const nameBuf = m.pdfium.wasmExports.malloc(nameLen);
      m.FPDFAnnot_GetFormFieldName(formEnvPtr, annotPtr, nameBuf, nameLen);
      fieldName = readUtf16(m, nameBuf, nameLen);
      m.pdfium.wasmExports.free(nameBuf);
    }

    const valLen = formEnvPtr
      ? m.FPDFAnnot_GetFormFieldValue(formEnvPtr, annotPtr, 0, 0)
      : 0;
    let fieldValue = "";
    if (valLen > 0) {
      const valBuf = m.pdfium.wasmExports.malloc(valLen);
      m.FPDFAnnot_GetFormFieldValue(formEnvPtr, annotPtr, valBuf, valLen);
      fieldValue = readUtf16(m, valBuf, valLen);
      m.pdfium.wasmExports.free(valBuf);
    }

    const fieldFlags = formEnvPtr
      ? m.FPDFAnnot_GetFormFieldFlags(formEnvPtr, annotPtr)
      : 0;
    const isReadOnly = (fieldFlags & 1) !== 0; 
    const isRequired = (fieldFlags & 2) !== 0;

    const isChecked = formEnvPtr
      ? m.FPDFAnnot_IsChecked(formEnvPtr, annotPtr)
      : false;

    const rectBuf = m.pdfium.wasmExports.malloc(4 * 4); 
    let hasRect = false;
    try {
      hasRect = m.FPDFAnnot_GetRect(annotPtr, rectBuf);
    } catch {
      m.pdfium.wasmExports.free(rectBuf);
      throw new Error("FPDFAnnot_GetRect crashed");
    }

    let widgetRect: PdfiumWidgetRect | null = null;
    if (hasRect) {
      
      const rawLeft = m.pdfium.getValue(rectBuf, "float");
      const rawBottom = m.pdfium.getValue(rectBuf + 4, "float");
      const rawRight = m.pdfium.getValue(rectBuf + 8, "float");
      const rawTop = m.pdfium.getValue(rectBuf + 12, "float");

      const annotLeft = Math.min(rawLeft, rawRight);
      const annotBottom = Math.min(rawBottom, rawTop);
      const annotRight = Math.max(rawLeft, rawRight);
      const annotTop = Math.max(rawBottom, rawTop);
      const pdfW = annotRight - annotLeft;
      const pdfH = annotTop - annotBottom;

      const relativeX = annotLeft - pageBox.left;
      const relativeY = annotBottom - pageBox.bottom;

      const cssX = relativeX;
      const cssY = cropHeight - relativeY - pdfH;

      if (pageIdx === 0 && annotIdx < 2) {
        console.debug(
          "[extractFormFields] annot[%d] raw rect: L=%.2f B=%.2f R=%.2f T=%.2f → css: x=%.2f y=%.2f w=%.2f h=%.2f (cropAdj: relX=%.2f relY=%.2f)",
          annotIdx,
          annotLeft,
          annotBottom,
          annotRight,
          annotTop,
          cssX,
          cssY,
          pdfW,
          pdfH,
          relativeX,
          relativeY,
        );
      }

      widgetRect = {
        pageIndex: pageIdx,
        x: cssX,
        y: cssY,
        width: pdfW,
        height: pdfH,
      };

      try {
        const daLen = m.FPDFAnnot_GetStringValue(annotPtr, "DA", 0, 0);
        if (daLen > 0) {
          const daBuf = m.pdfium.wasmExports.malloc(daLen);
          m.FPDFAnnot_GetStringValue(annotPtr, "DA", daBuf, daLen);
          const daStr = readUtf16(m, daBuf, daLen);
          m.pdfium.wasmExports.free(daBuf);
          const tfMatch = daStr.match(/(\d+(?:\.\d+)?)\s+Tf/);
          if (tfMatch) {
            const fs = parseFloat(tfMatch[1]);
            if (fs > 0) widgetRect.fontSize = fs;
          }
        }
      } catch {
        // DA extraction is non-critical
      }

      if (
        fieldType === PDF_FORM_FIELD_TYPE.CHECKBOX ||
        fieldType === PDF_FORM_FIELD_TYPE.RADIOBUTTON
      ) {
        try {
          const expLen = m.FPDFAnnot_GetFormFieldExportValue(
            formEnvPtr,
            annotPtr,
            0,
            0,
          );
          if (expLen > 0) {
            const expBuf = m.pdfium.wasmExports.malloc(expLen);
            m.FPDFAnnot_GetFormFieldExportValue(
              formEnvPtr,
              annotPtr,
              expBuf,
              expLen,
            );
            widgetRect.exportValue = readUtf16(m, expBuf, expLen);
            m.pdfium.wasmExports.free(expBuf);
          }
        } catch {
          // Export value extraction is non-critical
        }
        widgetRect.isChecked = isChecked;
      }
    }
    m.pdfium.wasmExports.free(rectBuf);

    const options: Array<{ label: string; isSelected: boolean }> = [];
    if (
      fieldType === PDF_FORM_FIELD_TYPE.COMBOBOX ||
      fieldType === PDF_FORM_FIELD_TYPE.LISTBOX ||
      fieldType === PDF_FORM_FIELD_TYPE.RADIOBUTTON
    ) {
      try {
        const optCount = m.FPDFAnnot_GetOptionCount(formEnvPtr, annotPtr);
        for (let oi = 0; oi < optCount; oi++) {
          const optLabelLen = m.FPDFAnnot_GetOptionLabel(
            formEnvPtr,
            annotPtr,
            oi,
            0,
            0,
          );
          let optLabel = "";
          if (optLabelLen > 0) {
            const optBuf = m.pdfium.wasmExports.malloc(optLabelLen);
            m.FPDFAnnot_GetOptionLabel(
              formEnvPtr,
              annotPtr,
              oi,
              optBuf,
              optLabelLen,
            );
            optLabel = readUtf16(m, optBuf, optLabelLen);
            m.pdfium.wasmExports.free(optBuf);
          }
          const isSel = m.FPDFAnnot_IsOptionSelected(formEnvPtr, annotPtr, oi);
          options.push({ label: optLabel, isSelected: isSel });
        }
      } catch {
        // Options extraction non-critical
      }
    }

    let tooltip: string | null = null;
    if (formEnvPtr) {
      try {
        const altLen = m.FPDFAnnot_GetFormFieldAlternateName(
          formEnvPtr,
          annotPtr,
          0,
          0,
        );
        if (altLen > 0) {
          const altBuf = m.pdfium.wasmExports.malloc(altLen);
          m.FPDFAnnot_GetFormFieldAlternateName(
            formEnvPtr,
            annotPtr,
            altBuf,
            altLen,
          );
          tooltip = readUtf16(m, altBuf, altLen) || null;
          m.pdfium.wasmExports.free(altBuf);
        }
      } catch {
        // Alternate name extraction non-critical
      }
    }

    if (fieldName) {
      const existing = fieldMap.get(fieldName);
      if (existing) {
        if (widgetRect) existing.widgets.push(widgetRect);
        if (tooltip && !existing.tooltip) existing.tooltip = tooltip;
      } else {
        fieldMap.set(fieldName, {
          name: fieldName,
          type: fieldType as PDF_FORM_FIELD_TYPE,
          value: fieldValue,
          isChecked,
          isReadOnly,
          isRequired,
          flags: fieldFlags,
          options,
          widgets: widgetRect ? [widgetRect] : [],
          tooltip,
        });
      }
    }
  } finally {
    m.FPDFPage_CloseAnnot(annotPtr);
  }
}

export interface PdfiumSignature {
  
  contents: Uint8Array;
  
  byteRange: number[];
  
  subFilter: string;
  
  reason: string;
  
  time: string;
  
  docMDP: number;
}

export async function extractSignatures(
  data: ArrayBuffer | Uint8Array,
  password?: string,
): Promise<PdfiumSignature[]> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);

  try {
    const sigCount = m.FPDF_GetSignatureCount(docPtr);
    const results: PdfiumSignature[] = [];

    for (let i = 0; i < sigCount; i++) {
      const sigPtr = m.FPDF_GetSignatureObject(docPtr, i);
      if (!sigPtr) continue;

      const contentsLen = m.FPDFSignatureObj_GetContents(sigPtr, 0, 0);
      let contents = new Uint8Array(0);
      if (contentsLen > 0) {
        const buf = m.pdfium.wasmExports.malloc(contentsLen);
        m.FPDFSignatureObj_GetContents(sigPtr, buf, contentsLen);
        contents = new Uint8Array(contentsLen);
        for (let j = 0; j < contentsLen; j++) {
          contents[j] = m.pdfium.getValue(buf + j, "i8") & 0xff;
        }
        m.pdfium.wasmExports.free(buf);
      }

      const brLen = m.FPDFSignatureObj_GetByteRange(sigPtr, 0, 0);
      const byteRange: number[] = [];
      if (brLen > 0) {
        const brBuf = m.pdfium.wasmExports.malloc(brLen * 4);
        m.FPDFSignatureObj_GetByteRange(sigPtr, brBuf, brLen);
        for (let j = 0; j < brLen; j++) {
          byteRange.push(m.pdfium.getValue(brBuf + j * 4, "i32"));
        }
        m.pdfium.wasmExports.free(brBuf);
      }

      const sfLen = m.FPDFSignatureObj_GetSubFilter(sigPtr, 0, 0);
      let subFilter = "";
      if (sfLen > 0) {
        const sfBuf = m.pdfium.wasmExports.malloc(sfLen);
        m.FPDFSignatureObj_GetSubFilter(sigPtr, sfBuf, sfLen);
        subFilter = m.pdfium.UTF8ToString(sfBuf);
        m.pdfium.wasmExports.free(sfBuf);
      }

      const reasonLen = m.FPDFSignatureObj_GetReason(sigPtr, 0, 0);
      let reason = "";
      if (reasonLen > 0) {
        const reasonBuf = m.pdfium.wasmExports.malloc(reasonLen);
        m.FPDFSignatureObj_GetReason(sigPtr, reasonBuf, reasonLen);
        reason = readUtf16(m, reasonBuf, reasonLen);
        m.pdfium.wasmExports.free(reasonBuf);
      }

      const timeLen = m.FPDFSignatureObj_GetTime(sigPtr, 0, 0);
      let time = "";
      if (timeLen > 0) {
        const timeBuf = m.pdfium.wasmExports.malloc(timeLen);
        m.FPDFSignatureObj_GetTime(sigPtr, timeBuf, timeLen);
        time = m.pdfium.UTF8ToString(timeBuf);
        m.pdfium.wasmExports.free(timeBuf);
      }

      const docMDP = m.FPDFSignatureObj_GetDocMDPPermission(sigPtr);

      results.push({ contents, byteRange, subFilter, reason, time, docMDP });
    }

    return results;
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export async function renderPageToBitmap(
  data: ArrayBuffer | Uint8Array,
  pageIndex: number,
  scale: number = 1,
  password?: string,
): Promise<ImageData> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);

  try {
    const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!pagePtr) throw new Error(`PDFium: failed to load page ${pageIndex}`);

    const rawW = m.FPDF_GetPageWidthF(pagePtr);
    const rawH = m.FPDF_GetPageHeightF(pagePtr);
    const w = Math.round(rawW * scale);
    const h = Math.round(rawH * scale);

    const bitmapPtr = m.FPDFBitmap_Create(w, h, 1);
    
    m.FPDFBitmap_FillRect(bitmapPtr, 0, 0, w, h, 0xffffffff);

    m.FPDF_RenderPageBitmap(bitmapPtr, pagePtr, 0, 0, w, h, 0, 0x01 | 0x10);

    const bufferPtr = m.FPDFBitmap_GetBuffer(bitmapPtr);
    const stride = m.FPDFBitmap_GetStride(bitmapPtr);
    const pixelData = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcOff = y * stride + x * 4;
        const dstOff = (y * w + x) * 4;
        
        pixelData[dstOff] =
          m.pdfium.getValue(bufferPtr + srcOff + 2, "i8") & 0xff;
        pixelData[dstOff + 1] =
          m.pdfium.getValue(bufferPtr + srcOff + 1, "i8") & 0xff;
        pixelData[dstOff + 2] =
          m.pdfium.getValue(bufferPtr + srcOff, "i8") & 0xff;
        pixelData[dstOff + 3] =
          m.pdfium.getValue(bufferPtr + srcOff + 3, "i8") & 0xff;
      }
    }

    m.FPDFBitmap_Destroy(bitmapPtr);
    m.FPDF_ClosePage(pagePtr);

    return new ImageData(pixelData, w, h);
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export interface PdfiumLink {
  id: string;
  annotIndex: number;
  rect: { x: number; y: number; width: number; height: number };
  type: "internal" | "external" | "unknown";
  targetPage?: number;
  uri?: string;
}

export async function extractLinksFromPage(
  data: ArrayBuffer | Uint8Array,
  pageIndex: number,
  password?: string,
): Promise<{ links: PdfiumLink[]; pageWidth: number; pageHeight: number }> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);

  try {
    const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!pagePtr) return { links: [], pageWidth: 0, pageHeight: 0 };

    const pageWidth = m.FPDF_GetPageWidthF(pagePtr);
    const pageHeight = m.FPDF_GetPageHeightF(pagePtr);

    const links: PdfiumLink[] = [];
    const annotCount = m.FPDFPage_GetAnnotCount(pagePtr);

    for (let i = 0; i < annotCount; i++) {
      const annotPtr = m.FPDFPage_GetAnnot(pagePtr, i);
      if (!annotPtr) continue;

      const subtype = m.FPDFAnnot_GetSubtype(annotPtr);
      
      if (subtype !== 4) {
        m.FPDFPage_CloseAnnot(annotPtr);
        continue;
      }

      const rectBuf = m.pdfium.wasmExports.malloc(4 * 4);
      const hasRect = readAnnotRectAdjusted(m, annotPtr, rectBuf);
      if (!hasRect) {
        m.pdfium.wasmExports.free(rectBuf);
        m.FPDFPage_CloseAnnot(annotPtr);
        continue;
      }

      const rect = parseRectToCss(m, rectBuf, pageHeight);
      m.pdfium.wasmExports.free(rectBuf);

      const linkPtr = m.FPDFAnnot_GetLink(annotPtr);
      let linkType: "internal" | "external" | "unknown" = "unknown";
      let targetPage: number | undefined;
      let uri: string | undefined;

      if (linkPtr) {
        
        const actionPtr = m.FPDFLink_GetAction(linkPtr);
        if (actionPtr) {
          const actionType = m.FPDFAction_GetType(actionPtr);
          if (actionType === 3) {
            
            const uriLen = m.FPDFAction_GetURIPath(docPtr, actionPtr, 0, 0);
            if (uriLen > 0) {
              const uriBuf = m.pdfium.wasmExports.malloc(uriLen);
              m.FPDFAction_GetURIPath(docPtr, actionPtr, uriBuf, uriLen);
              uri = m.pdfium.UTF8ToString(uriBuf);
              m.pdfium.wasmExports.free(uriBuf);
              linkType = "external";
            }
          } else if (actionType === 1) {
            
            const destPtr = m.FPDFAction_GetDest(docPtr, actionPtr);
            if (destPtr) {
              targetPage = m.FPDFDest_GetDestPageIndex(docPtr, destPtr);
              linkType = "internal";
            }
          }
        }

        if (linkType === "unknown") {
          const destPtr = m.FPDFLink_GetDest(docPtr, linkPtr);
          if (destPtr) {
            targetPage = m.FPDFDest_GetDestPageIndex(docPtr, destPtr);
            linkType = "internal";
          }
        }
      }

      links.push({
        id: `link-${pageIndex}-${i}`,
        annotIndex: i,
        rect,
        type: linkType,
        targetPage,
        uri,
      });

      m.FPDFPage_CloseAnnot(annotPtr);
    }

    m.FPDF_ClosePage(pagePtr);
    return { links, pageWidth, pageHeight };
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export async function createEmptyDocument(): Promise<ArrayBuffer> {
  const m = await getPdfiumModule();
  const docPtr = m.FPDF_CreateNewDocument();
  if (!docPtr) throw new Error("PDFium: failed to create new document");
  const writerPtr = m.PDFiumExt_OpenFileWriter();
  m.PDFiumExt_SaveAsCopy(docPtr, writerPtr);
  const size = m.PDFiumExt_GetFileWriterSize(writerPtr);
  const outBuf = m.pdfium.wasmExports.malloc(size);
  m.PDFiumExt_GetFileWriterData(writerPtr, outBuf, size);
  const result = new ArrayBuffer(size);
  const view = new Uint8Array(result);
  for (let i = 0; i < size; i++) {
    view[i] = m.pdfium.getValue(outBuf + i, "i8") & 0xff;
  }
  m.pdfium.wasmExports.free(outBuf);
  m.PDFiumExt_CloseFileWriter(writerPtr);
  closeDocAndFreeBuffer(m, docPtr);
  return result;
}

export async function saveRawDocument(docPtr: number): Promise<ArrayBuffer> {
  const m = await getPdfiumModule();
  const writerPtr = m.PDFiumExt_OpenFileWriter();
  m.PDFiumExt_SaveAsCopy(docPtr, writerPtr);
  const size = m.PDFiumExt_GetFileWriterSize(writerPtr);
  const outBuf = m.pdfium.wasmExports.malloc(size);
  m.PDFiumExt_GetFileWriterData(writerPtr, outBuf, size);
  const result = new ArrayBuffer(size);
  const view = new Uint8Array(result);
  for (let i = 0; i < size; i++) {
    view[i] = m.pdfium.getValue(outBuf + i, "i8") & 0xff;
  }
  m.pdfium.wasmExports.free(outBuf);
  m.PDFiumExt_CloseFileWriter(writerPtr);
  return result;
}

export async function importPages(
  destDocPtr: number,
  srcDocPtr: number,
  pageRange?: string,
  insertIndex?: number,
): Promise<boolean> {
  const m = await getPdfiumModule();
  return m.FPDF_ImportPages(
    destDocPtr,
    srcDocPtr,
    pageRange ?? "",
    insertIndex ?? 0,
  );
}

export function degreesToPdfiumRotation(degrees: number): number {
  const normalized = ((degrees % 360) + 360) % 360;
  switch (normalized) {
    case 90:
      return 1;
    case 180:
      return 2;
    case 270:
      return 3;
    default:
      return 0;
  }
}

export async function setPageRotation(
  docPtr: number,
  pageIndex: number,
  rotation: number,
): Promise<void> {
  const m = await getPdfiumModule();
  const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
  if (!pagePtr) throw new Error(`PDFium: failed to load page ${pageIndex}`);
  m.FPDFPage_SetRotation(pagePtr, rotation);
  m.FPDF_ClosePage(pagePtr);
}

export async function addNewPage(
  docPtr: number,
  insertIndex: number,
  width: number,
  height: number,
): Promise<void> {
  const m = await getPdfiumModule();
  const pagePtr = m.FPDFPage_New(docPtr, insertIndex, width, height);
  if (pagePtr) m.FPDF_ClosePage(pagePtr);
}

export async function getMetadata(
  data: ArrayBuffer | Uint8Array,
  password?: string,
): Promise<Record<string, string>> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);
  try {
    const tags = [
      "Title",
      "Author",
      "Subject",
      "Keywords",
      "Creator",
      "Producer",
    ];
    const meta: Record<string, string> = {};
    for (const tag of tags) {
      const len = m.FPDF_GetMetaText(docPtr, tag, 0, 0);
      if (len > 0) {
        const buf = m.pdfium.wasmExports.malloc(len);
        m.FPDF_GetMetaText(docPtr, tag, buf, len);
        meta[tag] = readUtf16(m, buf, len);
        m.pdfium.wasmExports.free(buf);
      }
    }
    return meta;
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export interface PdfiumSignatureFieldRect {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fieldName: string;
}

export async function extractSignatureFieldRects(
  data: ArrayBuffer | Uint8Array,
  password?: string,
): Promise<PdfiumSignatureFieldRect[]> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);
  try {
    const formInfoPtr = m.PDFiumExt_OpenFormFillInfo();
    const formEnvPtr = m.PDFiumExt_InitFormFillEnvironment(docPtr, formInfoPtr);
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const results: PdfiumSignatureFieldRect[] = [];

    for (let pageIdx = 0; pageIdx < pageCount; pageIdx++) {
      const pagePtr = m.FPDF_LoadPage(docPtr, pageIdx);
      if (!pagePtr) continue;
      if (formEnvPtr) m.FORM_OnAfterLoadPage(pagePtr, formEnvPtr);

      const pageBox = readEffectivePageBox(m, pagePtr);
      const cropHeight = pageBox.top - pageBox.bottom;
      const annotCount = m.FPDFPage_GetAnnotCount(pagePtr);

      for (let annotIdx = 0; annotIdx < annotCount; annotIdx++) {
        const annotPtr = m.FPDFPage_GetAnnot(pagePtr, annotIdx);
        if (!annotPtr) continue;

        const subtype = m.FPDFAnnot_GetSubtype(annotPtr);
        if (subtype !== 20) {
          
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const fieldType = formEnvPtr
          ? m.FPDFAnnot_GetFormFieldType(formEnvPtr, annotPtr)
          : 0;

        if (fieldType !== PDF_FORM_FIELD_TYPE.SIGNATURE) {
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const nameLen = m.FPDFAnnot_GetFormFieldName(
          formEnvPtr,
          annotPtr,
          0,
          0,
        );
        let name = "";
        if (nameLen > 0) {
          const nameBuf = m.pdfium.wasmExports.malloc(nameLen);
          m.FPDFAnnot_GetFormFieldName(formEnvPtr, annotPtr, nameBuf, nameLen);
          name = readUtf16(m, nameBuf, nameLen);
          m.pdfium.wasmExports.free(nameBuf);
        }

        const rectBuf = m.pdfium.wasmExports.malloc(4 * 4);
        const hasRect = m.FPDFAnnot_GetRect(annotPtr, rectBuf);
        if (hasRect) {
          const rawLeft = m.pdfium.getValue(rectBuf, "float");
          const rawBottom = m.pdfium.getValue(rectBuf + 4, "float");
          const rawRight = m.pdfium.getValue(rectBuf + 8, "float");
          const rawTop = m.pdfium.getValue(rectBuf + 12, "float");

          const aLeft = Math.min(rawLeft, rawRight);
          const aBottom = Math.min(rawBottom, rawTop);
          const aRight = Math.max(rawLeft, rawRight);
          const aTop = Math.max(rawBottom, rawTop);
          const pdfW = aRight - aLeft;
          const pdfH = aTop - aBottom;

          const relX = aLeft - pageBox.left;
          const relY = aBottom - pageBox.bottom;

          results.push({
            pageIndex: pageIdx,
            x: relX,
            y: cropHeight - relY - pdfH,
            width: pdfW,
            height: pdfH,
            fieldName: name,
          });
        }
        m.pdfium.wasmExports.free(rectBuf);
        m.FPDFPage_CloseAnnot(annotPtr);
      }

      if (formEnvPtr) m.FORM_OnBeforeClosePage(pagePtr, formEnvPtr);
      m.FPDF_ClosePage(pagePtr);
    }

    if (formEnvPtr) m.PDFiumExt_ExitFormFillEnvironment(formEnvPtr);
    if (formInfoPtr) m.PDFiumExt_CloseFormFillInfo(formInfoPtr);

    return results;
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export interface SignatureFieldAppearance {
  pageIndex: number;
  
  x: number;
  
  y: number;
  
  width: number;
  
  height: number;
  fieldName: string;
  
  imageData: ImageData | null;
  
  sourcePageWidth: number;
  
  sourcePageHeight: number;
}

const RENDER_FLAG_REVERSE_BYTE_ORDER = 0x10;

const AP_MODE_NORMAL = 0;

async function renderWidgetAppearance(
  m: WrappedPdfiumModule,
  bitmapPtr: number,
  heapPtr: number,
  wDev: number,
  hDev: number,
  stride: number,
  bytes: number,
  pagePtr: number,
  annotPtr: number,
  annotLeft: number,
  annotTop: number,
  pdfW: number,
  pdfH: number,
  cssX: number,
  cssY: number,
  cropWidth: number,
  cropHeight: number,
  formEnvPtr: number,
  dpr: number,
): Promise<ImageData | null> {
  const matrixPtr = m.pdfium.wasmExports.malloc(6 * 4);
  const pdfiumRuntime = m.pdfium as typeof m.pdfium & ExtendedPdfiumRuntime;
  const matrixView = new Float32Array(
    pdfiumRuntime.HEAPF32.buffer,
    matrixPtr,
    6,
  );
  const sx = wDev / pdfW;
  const sy = hDev / pdfH;
  matrixView.set([sx, 0, 0, -sy, -sx * annotLeft, sy * annotTop]);

  let ok = false;
  try {
    ok = !!m.EPDF_RenderAnnotBitmap(
      bitmapPtr,
      pagePtr,
      annotPtr,
      AP_MODE_NORMAL,
      matrixPtr,
      RENDER_FLAG_REVERSE_BYTE_ORDER,
    );
  } catch {
    /* Extension not available */
  }
  m.pdfium.wasmExports.free(matrixPtr);
  m.FPDFBitmap_Destroy(bitmapPtr);

  let imageData: ImageData | null = null;
  if (ok) {
    const rgba = new Uint8ClampedArray(
      pdfiumRuntime.HEAPU8.subarray(heapPtr, heapPtr + bytes),
    );
    let hasVisible = false;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] > 0) {
        hasVisible = true;
        break;
      }
    }
    if (hasVisible) imageData = new ImageData(rgba, wDev, hDev);
  }
  m.pdfium.wasmExports.free(heapPtr);

  if (!imageData && formEnvPtr) {
    const heap2 = m.pdfium.wasmExports.malloc(bytes);
    const bmp2 = m.FPDFBitmap_CreateEx(wDev, hDev, 4, heap2, stride);
    m.FPDFBitmap_FillRect(bmp2, 0, 0, wDev, hDev, 0x00000000);

    const fullW = Math.round(cropWidth * dpr);
    const fullH = Math.round(cropHeight * dpr);
    const startX = Math.round(-cssX * dpr);
    const startY = Math.round(-cssY * dpr);

    try {
      m.FPDF_RenderPageBitmap(
        bmp2,
        pagePtr,
        startX,
        startY,
        fullW,
        fullH,
        0,
        0x01 | 0x10,
      );
      m.FPDF_FFLDraw(
        formEnvPtr,
        bmp2,
        pagePtr,
        startX,
        startY,
        fullW,
        fullH,
        0,
        0x01 | 0x10,
      );
    } catch {
      /* fallback not available */
    }

    m.FPDFBitmap_Destroy(bmp2);

    const rgba2 = new Uint8ClampedArray(
      pdfiumRuntime.HEAPU8.subarray(heap2, heap2 + bytes),
    );
    let hasVisible2 = false;
    for (let i = 3; i < rgba2.length; i += 4) {
      if (rgba2[i] > 0) {
        hasVisible2 = true;
        break;
      }
    }
    if (hasVisible2) imageData = new ImageData(rgba2, wDev, hDev);
    m.pdfium.wasmExports.free(heap2);
  }

  return imageData;
}

export async function renderSignatureFieldAppearances(
  data: ArrayBuffer | Uint8Array,
  password?: string,
  pageIndexes?: number[],
): Promise<SignatureFieldAppearance[]> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);

  try {
    const formInfoPtr = m.PDFiumExt_OpenFormFillInfo();
    const formEnvPtr = m.PDFiumExt_InitFormFillEnvironment(docPtr, formInfoPtr);
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const results: SignatureFieldAppearance[] = [];
    const pages = pageIndexes ?? Array.from({ length: pageCount }, (_, i) => i);

    for (const pageIdx of pages) {
      if (pageIdx < 0 || pageIdx >= pageCount) continue;
      const pagePtr = m.FPDF_LoadPage(docPtr, pageIdx);
      if (!pagePtr) continue;
      if (formEnvPtr) m.FORM_OnAfterLoadPage(pagePtr, formEnvPtr);

      const pageBox = readEffectivePageBox(m, pagePtr);
      const cropWidth = pageBox.right - pageBox.left;
      const cropHeight = pageBox.top - pageBox.bottom;
      const annotCount = m.FPDFPage_GetAnnotCount(pagePtr);

      for (let annotIdx = 0; annotIdx < annotCount; annotIdx++) {
        const annotPtr = m.FPDFPage_GetAnnot(pagePtr, annotIdx);
        if (!annotPtr) continue;

        const subtype = m.FPDFAnnot_GetSubtype(annotPtr);
        if (subtype !== 20) {
          
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const fieldType = formEnvPtr
          ? m.FPDFAnnot_GetFormFieldType(formEnvPtr, annotPtr)
          : 0;

        if (fieldType !== PDF_FORM_FIELD_TYPE.SIGNATURE) {
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const nameLen = m.FPDFAnnot_GetFormFieldName(
          formEnvPtr,
          annotPtr,
          0,
          0,
        );
        let name = "";
        if (nameLen > 0) {
          const nameBuf = m.pdfium.wasmExports.malloc(nameLen);
          m.FPDFAnnot_GetFormFieldName(formEnvPtr, annotPtr, nameBuf, nameLen);
          name = readUtf16(m, nameBuf, nameLen);
          m.pdfium.wasmExports.free(nameBuf);
        }

        const rectBuf = m.pdfium.wasmExports.malloc(4 * 4);
        let hasRect = false;
        try {
          hasRect = m.FPDFAnnot_GetRect(annotPtr, rectBuf);
        } catch {
          m.pdfium.wasmExports.free(rectBuf);
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }
        if (!hasRect) {
          m.pdfium.wasmExports.free(rectBuf);
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const rawLeft = m.pdfium.getValue(rectBuf, "float");
        const rawBottom = m.pdfium.getValue(rectBuf + 4, "float");
        const rawRight = m.pdfium.getValue(rectBuf + 8, "float");
        const rawTop = m.pdfium.getValue(rectBuf + 12, "float");
        m.pdfium.wasmExports.free(rectBuf);

        const annotLeft = Math.min(rawLeft, rawRight);
        const annotBottom = Math.min(rawBottom, rawTop);
        const annotRight = Math.max(rawLeft, rawRight);
        const annotTop = Math.max(rawBottom, rawTop);
        const pdfW = annotRight - annotLeft;
        const pdfH = annotTop - annotBottom;

        const relativeX = annotLeft - pageBox.left;
        const relativeY = annotBottom - pageBox.bottom;
        const cssX = relativeX;
        const cssY = cropHeight - relativeY - pdfH;

        let imageData: ImageData | null = null;

        if (pdfW > 0.5 && pdfH > 0.5) {
          const dpr =
            typeof window !== "undefined"
              ? Math.min(window.devicePixelRatio || 1, 3)
              : 1;
          const wDev = Math.max(1, Math.round(pdfW * dpr));
          const hDev = Math.max(1, Math.round(pdfH * dpr));
          const stride = wDev * 4;
          const bytes = stride * hDev;
          const heapPtr = m.pdfium.wasmExports.malloc(bytes);
          const bitmapPtr = m.FPDFBitmap_CreateEx(
            wDev,
            hDev,
            4 ,
            heapPtr,
            stride,
          );
          m.FPDFBitmap_FillRect(bitmapPtr, 0, 0, wDev, hDev, 0x00000000);

          const sx = wDev / pdfW;
          const sy = hDev / pdfH;
          const matrixPtr = m.pdfium.wasmExports.malloc(6 * 4);
          const pdfiumRuntime = m.pdfium as typeof m.pdfium &
            ExtendedPdfiumRuntime;
          const matrixView = new Float32Array(
            pdfiumRuntime.HEAPF32.buffer,
            matrixPtr,
            6,
          );
          matrixView.set([sx, 0, 0, -sy, -sx * annotLeft, sy * annotTop]);

          let ok = false;
          try {
            ok = !!m.EPDF_RenderAnnotBitmap(
              bitmapPtr,
              pagePtr,
              annotPtr,
              AP_MODE_NORMAL,
              matrixPtr,
              RENDER_FLAG_REVERSE_BYTE_ORDER,
            );
          } catch {
            // Extension not available — fall through to FPDF_FFLDraw.
          }

          m.pdfium.wasmExports.free(matrixPtr);
          m.FPDFBitmap_Destroy(bitmapPtr);

          if (ok) {
            const rgba = new Uint8ClampedArray(
              pdfiumRuntime.HEAPU8.subarray(heapPtr, heapPtr + bytes),
            );
            let hasVisible = false;
            for (let i = 3; i < rgba.length; i += 4) {
              if (rgba[i] > 0) {
                hasVisible = true;
                break;
              }
            }
            if (hasVisible) {
              imageData = new ImageData(rgba, wDev, hDev);
            }
          }
          m.pdfium.wasmExports.free(heapPtr);

          if (!imageData && formEnvPtr) {
            const heap2 = m.pdfium.wasmExports.malloc(bytes);
            const bmp2 = m.FPDFBitmap_CreateEx(wDev, hDev, 4, heap2, stride);
            m.FPDFBitmap_FillRect(bmp2, 0, 0, wDev, hDev, 0x00000000);

            const fullW = Math.round(cropWidth * dpr);
            const fullH = Math.round(cropHeight * dpr);
            const startX = Math.round(-cssX * dpr);
            const startY = Math.round(-cssY * dpr);

            try {
              
              m.FPDF_RenderPageBitmap(
                bmp2,
                pagePtr,
                startX,
                startY,
                fullW,
                fullH,
                0,
                0x01 | 0x10, // FPDF_ANNOT | FPDF_REVERSE_BYTE_ORDER
              );
              
              m.FPDF_FFLDraw(
                formEnvPtr,
                bmp2,
                pagePtr,
                startX,
                startY,
                fullW,
                fullH,
                0,
                0x01 | 0x10,
              );
            } catch {
              // FPDF_FFLDraw not available or failed.
            }

            m.FPDFBitmap_Destroy(bmp2);

            const rgba2 = new Uint8ClampedArray(
              pdfiumRuntime.HEAPU8.subarray(heap2, heap2 + bytes),
            );
            let hasVisible2 = false;
            for (let i = 3; i < rgba2.length; i += 4) {
              if (rgba2[i] > 0) {
                hasVisible2 = true;
                break;
              }
            }
            if (hasVisible2) {
              imageData = new ImageData(rgba2, wDev, hDev);
            }
            m.pdfium.wasmExports.free(heap2);
          }
        }

        m.FPDFPage_CloseAnnot(annotPtr);

        results.push({
          pageIndex: pageIdx,
          x: cssX,
          y: cssY,
          width: pdfW,
          height: pdfH,
          fieldName: name,
          imageData,
          sourcePageWidth: cropWidth,
          sourcePageHeight: cropHeight,
        });
      }

      if (formEnvPtr) m.FORM_OnBeforeClosePage(pagePtr, formEnvPtr);
      m.FPDF_ClosePage(pagePtr);
    }

    if (formEnvPtr) m.PDFiumExt_ExitFormFillEnvironment(formEnvPtr);
    if (formInfoPtr) m.PDFiumExt_CloseFormFillInfo(formInfoPtr);

    return results;
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

export async function renderButtonFieldAppearances(
  data: ArrayBuffer | Uint8Array,
  password?: string,
  pageIndexes?: number[],
): Promise<SignatureFieldAppearance[]> {
  const m = await getPdfiumModule();
  const docPtr = await openRawDocumentSafe(data, password);

  try {
    const formInfoPtr = m.PDFiumExt_OpenFormFillInfo();
    const formEnvPtr = m.PDFiumExt_InitFormFillEnvironment(docPtr, formInfoPtr);
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const buttonResults: SignatureFieldAppearance[] = [];
    const pages = pageIndexes ?? Array.from({ length: pageCount }, (_, i) => i);

    for (const pageIdx of pages) {
      if (pageIdx < 0 || pageIdx >= pageCount) continue;
      const pagePtr = m.FPDF_LoadPage(docPtr, pageIdx);
      if (!pagePtr) continue;
      if (formEnvPtr) m.FORM_OnAfterLoadPage(pagePtr, formEnvPtr);

      const pageBox = readEffectivePageBox(m, pagePtr);
      const cropWidth = pageBox.right - pageBox.left;
      const cropHeight = pageBox.top - pageBox.bottom;
      const annotCount = m.FPDFPage_GetAnnotCount(pagePtr);

      for (let annotIdx = 0; annotIdx < annotCount; annotIdx++) {
        const annotPtr = m.FPDFPage_GetAnnot(pagePtr, annotIdx);
        if (!annotPtr) continue;

        const subtype = m.FPDFAnnot_GetSubtype(annotPtr);
        if (subtype !== 20) {
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const fieldType = formEnvPtr
          ? m.FPDFAnnot_GetFormFieldType(formEnvPtr, annotPtr)
          : 0;
        if (fieldType !== PDF_FORM_FIELD_TYPE.PUSHBUTTON) {
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const nameLen = m.FPDFAnnot_GetFormFieldName(
          formEnvPtr,
          annotPtr,
          0,
          0,
        );
        let btnName = "";
        if (nameLen > 0) {
          const nameBuf = m.pdfium.wasmExports.malloc(nameLen);
          m.FPDFAnnot_GetFormFieldName(formEnvPtr, annotPtr, nameBuf, nameLen);
          btnName = readUtf16(m, nameBuf, nameLen);
          m.pdfium.wasmExports.free(nameBuf);
        }

        const rectBuf = m.pdfium.wasmExports.malloc(4 * 4);
        let hasRect = false;
        try {
          hasRect = m.FPDFAnnot_GetRect(annotPtr, rectBuf);
        } catch {
          m.pdfium.wasmExports.free(rectBuf);
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }
        if (!hasRect) {
          m.pdfium.wasmExports.free(rectBuf);
          m.FPDFPage_CloseAnnot(annotPtr);
          continue;
        }

        const rawLeft = m.pdfium.getValue(rectBuf, "float");
        const rawBottom = m.pdfium.getValue(rectBuf + 4, "float");
        const rawRight = m.pdfium.getValue(rectBuf + 8, "float");
        const rawTop = m.pdfium.getValue(rectBuf + 12, "float");
        m.pdfium.wasmExports.free(rectBuf);

        const annotLeft = Math.min(rawLeft, rawRight);
        const annotBottom = Math.min(rawBottom, rawTop);
        const annotRight = Math.max(rawLeft, rawRight);
        const annotTopVal = Math.max(rawBottom, rawTop);
        const pdfW = annotRight - annotLeft;
        const pdfH = annotTopVal - annotBottom;

        const relativeX = annotLeft - pageBox.left;
        const relativeY = annotBottom - pageBox.bottom;
        const cssX = relativeX;
        const cssY = cropHeight - relativeY - pdfH;

        let imageData: ImageData | null = null;

        if (pdfW > 0.5 && pdfH > 0.5) {
          const dpr =
            typeof window !== "undefined"
              ? Math.min(window.devicePixelRatio || 1, 3)
              : 1;
          const wDev = Math.max(1, Math.round(pdfW * dpr));
          const hDev = Math.max(1, Math.round(pdfH * dpr));
          const stride = wDev * 4;
          const bytes = stride * hDev;
          const heapPtr = m.pdfium.wasmExports.malloc(bytes);
          const bitmapPtr = m.FPDFBitmap_CreateEx(
            wDev,
            hDev,
            4,
            heapPtr,
            stride,
          );
          m.FPDFBitmap_FillRect(bitmapPtr, 0, 0, wDev, hDev, 0x00000000);

          imageData = await renderWidgetAppearance(
            m,
            bitmapPtr,
            heapPtr,
            wDev,
            hDev,
            stride,
            bytes,
            pagePtr,
            annotPtr,
            annotLeft,
            annotTopVal,
            pdfW,
            pdfH,
            cssX,
            cssY,
            cropWidth,
            cropHeight,
            formEnvPtr,
            dpr,
          );
        }

        m.FPDFPage_CloseAnnot(annotPtr);
        buttonResults.push({
          pageIndex: pageIdx,
          x: cssX,
          y: cssY,
          width: pdfW,
          height: pdfH,
          fieldName: btnName,
          imageData,
          sourcePageWidth: cropWidth,
          sourcePageHeight: cropHeight,
        });
      }

      if (formEnvPtr) m.FORM_OnBeforeClosePage(pagePtr, formEnvPtr);
      m.FPDF_ClosePage(pagePtr);
    }

    if (formEnvPtr) m.PDFiumExt_ExitFormFillEnvironment(formEnvPtr);
    if (formInfoPtr) m.PDFiumExt_CloseFormFillInfo(formInfoPtr);

    return buttonResults;
  } finally {
    closeDocAndFreeBuffer(m, docPtr);
  }
}

