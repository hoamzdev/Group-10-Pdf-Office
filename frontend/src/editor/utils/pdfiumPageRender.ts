
import {
  getPdfiumModule,
  type ExtendedPdfiumRuntime,
} from "@editor/services/pdfiumService";

function copyRows(
  heap: Uint8Array,
  bufferPtr: number,
  stride: number,
  w: number,
  h: number,
): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcRow = bufferPtr + y * stride;
    pixels.set(heap.subarray(srcRow, srcRow + w * 4), y * w * 4);
  }
  return pixels;
}

const PDFIUM_RENDER_FLAGS = 0x01 | 0x10;

export interface RenderPdfiumPageOptions {
  
  applyRotation?: boolean;
  
  format?: "png" | "jpeg";
  
  quality?: number;
}

export async function renderPdfiumPageDataUrl(
  docPtr: number,
  pageIndex: number,
  scale: number,
  options: RenderPdfiumPageOptions = {},
): Promise<string | null> {
  const { applyRotation = true, format = "png", quality } = options;
  const m = await getPdfiumModule();

  const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
  if (!pagePtr) return null;

  try {
    
    const rawW = m.FPDF_GetPageWidthF(pagePtr);
    const rawH = m.FPDF_GetPageHeightF(pagePtr);
    
    const pageRotQuarters = m.FPDFPage_GetRotation(pagePtr) | 0;

    const isQuarterTurn = pageRotQuarters === 1 || pageRotQuarters === 3;

    const outW = applyRotation ? rawW : isQuarterTurn ? rawH : rawW;
    const outH = applyRotation ? rawH : isQuarterTurn ? rawW : rawH;
    const renderRotate = applyRotation ? 0 : (4 - pageRotQuarters) % 4;

    const w = Math.max(1, Math.round(outW * scale));
    const h = Math.max(1, Math.round(outH * scale));

    const bitmapPtr = m.FPDFBitmap_Create(w, h, 1);
    try {
      
      m.FPDFBitmap_FillRect(bitmapPtr, 0, 0, w, h, 0xffffffff);
      m.FPDF_RenderPageBitmap(
        bitmapPtr,
        pagePtr,
        0,
        0,
        w,
        h,
        renderRotate,
        PDFIUM_RENDER_FLAGS,
      );

      const bufferPtr = m.FPDFBitmap_GetBuffer(bitmapPtr);
      const stride = m.FPDFBitmap_GetStride(bitmapPtr);
      const heap = (m.pdfium as typeof m.pdfium & ExtendedPdfiumRuntime).HEAPU8;

      const pixels =
        stride === w * 4
          ? new Uint8ClampedArray(
              heap.buffer as ArrayBuffer,
              bufferPtr,
              w * h * 4,
            )
          : copyRows(heap, bufferPtr, stride, w, h);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.putImageData(new ImageData(pixels, w, h), 0, 0);
      return format === "jpeg"
        ? canvas.toDataURL("image/jpeg", quality ?? 0.8)
        : canvas.toDataURL();
    } finally {
      m.FPDFBitmap_Destroy(bitmapPtr);
    }
  } finally {
    m.FPDF_ClosePage(pagePtr);
  }
}

export async function readPdfiumPageMetadata(
  docPtr: number,
  pageIndex: number,
): Promise<{ width: number; height: number; rotation: number } | null> {
  const m = await getPdfiumModule();
  const pagePtr = m.FPDF_LoadPage(docPtr, pageIndex);
  if (!pagePtr) return null;
  try {
    const width = m.FPDF_GetPageWidthF(pagePtr);
    const height = m.FPDF_GetPageHeightF(pagePtr);
    const rotation = ((m.FPDFPage_GetRotation(pagePtr) | 0) & 3) * 90;
    return { width, height, rotation };
  } finally {
    m.FPDF_ClosePage(pagePtr);
  }
}
