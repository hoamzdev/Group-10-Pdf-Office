import {
  openRawDocumentSafe,
  closeRawDocument,
  getPdfiumModule,
  PdfiumOpenError,
  FPDF_ERR_PASSWORD,
} from "@editor/services/pdfiumService";
import {
  renderPdfiumPageDataUrl,
  readPdfiumPageMetadata,
} from "@editor/utils/pdfiumPageRender";
import { jpegExifOrientation } from "@editor/utils/jpegOrientation";
import { getDocumentBytes } from "@editor/services/documentBytesCache";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import { looksEncryptedFromTrailer } from "@editor/utils/pdfEncryptionProbe";
import { isDamagedPdfError } from "@editor/utils/pdfDamage";
import { LARGE_PDF_PARSE_LIMIT } from "@editor/utils/pdfParseLimit";

export interface ThumbnailWithMetadata {
  thumbnail: string; 
  pageCount: number;
  pageRotations?: number[]; 
  pageDimensions?: Array<{ width: number; height: number }>;
  isEncrypted?: boolean;
  
  isDamaged?: boolean;
}

export function calculateScaleFromFileSize(fileSize: number): number {
  const MB = 1024 * 1024;
  if (fileSize < 10 * MB) return 1.0; 
  if (fileSize < 50 * MB) return 0.8; 
  if (fileSize < 200 * MB) return 0.6; 
  if (fileSize < 500 * MB) return 0.4; 
  return 0.3; 
}

function reportThumbnailFailure(file: File, error: unknown): void {
  console.warn(`Thumbnail generation failed for ${file.name}:`, error);
}

export { LARGE_PDF_PARSE_LIMIT };

const LINEARIZED_PREFIX_BYTES = 2 * 1024 * 1024;

const IMAGE_THUMBNAIL_MAX_SIZE = 320;

const IMAGE_HEADER_PROBE_BYTES = 256 * 1024;

const IMAGE_HEADER_PROBE_LIMIT = 4 * 1024 * 1024;

const METADATA_YIELD_INTERVAL = 50;

async function collectAllPageMetadata(
  docPtr: number,
  pageCount: number,
  pageRotations: number[],
  pageDimensions: Array<{ width: number; height: number }>,
): Promise<void> {
  for (let i = 1; i < pageCount; i++) {
    if (i % METADATA_YIELD_INTERVAL === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const meta = await readPdfiumPageMetadata(docPtr, i);
    if (!meta) continue;
    pageRotations[i] = meta.rotation;
    pageDimensions[i] = { width: meta.width, height: meta.height };
  }
}

interface PdfiumRenderResult {
  thumbnail: string;
  pageCount: number;
  pageRotations: number[];
  pageDimensions: Array<{ width: number; height: number }>;
  
  isEncrypted?: boolean;
}

async function renderPdfThumbnailPdfium(
  data: ArrayBuffer,
  scale: number,
  applyRotation: boolean,
  collectAllPagesMetadata: boolean,
  password?: string,
): Promise<PdfiumRenderResult> {
  const m = await getPdfiumModule();
  let docPtr: number;
  try {
    docPtr = await openRawDocumentSafe(data, password);
  } catch (error) {
    if (error instanceof PdfiumOpenError && error.code === FPDF_ERR_PASSWORD) {
      return {
        thumbnail: "",
        pageCount: 1,
        pageRotations: [],
        pageDimensions: [],
        isEncrypted: true,
      };
    }
    throw error;
  }

  try {
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const thumbnail = await renderPdfiumPageDataUrl(docPtr, 0, scale, {
      applyRotation,
    });
    if (!thumbnail) throw new Error("PDFium: failed to render page 0");

    const firstMeta = await readPdfiumPageMetadata(docPtr, 0);
    const pageRotations: number[] = [firstMeta?.rotation ?? 0];
    const pageDimensions: Array<{ width: number; height: number }> = [
      {
        width: firstMeta?.width ?? 0,
        height: firstMeta?.height ?? 0,
      },
    ];

    if (collectAllPagesMetadata) {
      await collectAllPageMetadata(
        docPtr,
        pageCount,
        pageRotations,
        pageDimensions,
      );
    }

    return { thumbnail, pageCount, pageRotations, pageDimensions };
  } finally {
    await closeRawDocument(docPtr);
  }
}

async function renderPdfThumbnailPairPdfium(
  data: ArrayBuffer,
  scale: number,
  collectAllPagesMetadata: boolean,
  password?: string,
): Promise<{ unrotated: PdfiumRenderResult; rotated: PdfiumRenderResult }> {
  const m = await getPdfiumModule();
  let docPtr: number;
  try {
    docPtr = await openRawDocumentSafe(data, password);
  } catch (error) {
    if (error instanceof PdfiumOpenError && error.code === FPDF_ERR_PASSWORD) {
      const encrypted: PdfiumRenderResult = {
        thumbnail: "",
        pageCount: 1,
        pageRotations: [],
        pageDimensions: [],
        isEncrypted: true,
      };
      return { unrotated: encrypted, rotated: { ...encrypted } };
    }
    throw error;
  }

  try {
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const unrotatedThumb = await renderPdfiumPageDataUrl(docPtr, 0, scale, {
      applyRotation: false,
    });
    const rotatedThumb = await renderPdfiumPageDataUrl(docPtr, 0, scale, {
      applyRotation: true,
    });
    if (!unrotatedThumb || !rotatedThumb) {
      throw new Error("PDFium: failed to render page 0");
    }

    const firstMeta = await readPdfiumPageMetadata(docPtr, 0);
    const pageRotations: number[] = [firstMeta?.rotation ?? 0];
    const pageDimensions: Array<{ width: number; height: number }> = [
      { width: firstMeta?.width ?? 0, height: firstMeta?.height ?? 0 },
    ];
    if (collectAllPagesMetadata) {
      await collectAllPageMetadata(
        docPtr,
        pageCount,
        pageRotations,
        pageDimensions,
      );
    }

    const base = { pageCount, pageRotations, pageDimensions };
    return {
      unrotated: { thumbnail: unrotatedThumb, ...base },
      rotated: { thumbnail: rotatedThumb, ...base },
    };
  } finally {
    await closeRawDocument(docPtr);
  }
}

async function generatePDFThumbnail(
  arrayBuffer: ArrayBuffer,
  scale: number,
  password?: string,
): Promise<string> {
  const result = await renderPdfThumbnailPdfium(
    arrayBuffer,
    scale,
    true,
    false,
    password,
  );
  if (result.isEncrypted) {
    return "";
  }
  return result.thumbnail;
}

async function readImageDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(
      await file.slice(0, IMAGE_HEADER_PROBE_BYTES).arrayBuffer(),
    );
  } catch {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }

  if (
    bytes.length >= 10 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46
  ) {
    return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  }

  if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return {
      width: Math.abs(view.getInt32(18, true)),
      height: Math.abs(view.getInt32(22, true)),
    };
  }

  if (
    bytes.length >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(
      bytes[12],
      bytes[13],
      bytes[14],
      bytes[15],
    );
    if (chunk === "VP8X") {
      return {
        width: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)),
        height: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)),
      };
    }
    if (chunk === "VP8 ") {
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    }
    if (chunk === "VP8L") {
      const bits = view.getUint32(21, true);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    return null;
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    const limit = Math.min(file.size, IMAGE_HEADER_PROBE_LIMIT);
    for (let end = bytes.length; ; end = Math.min(end * 2, limit)) {
      const window =
        end === bytes.length
          ? bytes
          : new Uint8Array(await file.slice(0, end).arrayBuffer());
      const dimensions = readJpegDimensions(
        window,
        new DataView(window.buffer, window.byteOffset, window.byteLength),
      );
      if (dimensions) {

        const orientation = jpegExifOrientation(window);
        return orientation >= 5 && orientation <= 8
          ? { width: dimensions.height, height: dimensions.width }
          : dimensions;
      }
      if (end >= limit) return null;
    }
  }

  return null;
}

function readJpegDimensions(
  bytes: Uint8Array,
  view: DataView,
): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9) return null;
    const length = view.getUint16(offset + 2);
    if (length < 2) return null;
    const isStartOfFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isStartOfFrame) {
      return {
        height: view.getUint16(offset + 5),
        width: view.getUint16(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}

function thumbnailResizeOptions(
  source: { width: number; height: number },
  maxSize: number,
): {
  resizeWidth: number;
  resizeHeight: number;
} {
  const scale = Math.min(1, maxSize / Math.max(source.width, source.height));
  return {
    resizeWidth: Math.max(1, Math.round(source.width * scale)),
    resizeHeight: Math.max(1, Math.round(source.height * scale)),
  };
}

function paintThumbnail(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  bitmap: ImageBitmap,
): void {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, bitmap.width, bitmap.height);
  ctx.drawImage(bitmap, 0, 0);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function encodeThumbnailJpeg(bitmap: ImageBitmap): Promise<string> {
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2d context unavailable");
    paintThumbnail(ctx, bitmap);

    const blob = await canvas.convertToBlob({
      type: "image/jpeg",
      quality: 0.8,
    });
    return blobToDataUrl(blob);
  }

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  paintThumbnail(ctx, bitmap);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export async function generateImageThumbnail(
  file: File,
  maxSize: number,
): Promise<string> {
  const source = await readImageDimensions(file);

  if (!source) throw new Error("image dimensions unavailable");
  const bitmap = await createImageBitmap(file, {
    ...thumbnailResizeOptions(source, maxSize),
    resizeQuality: "high",
    imageOrientation: "from-image",
  });
  try {
    return await encodeThumbnailJpeg(bitmap);
  } finally {
    bitmap.close();
  }
}

export async function generateThumbnailForFile(file: File): Promise<string> {
  
  if (file.size >= LARGE_PDF_PARSE_LIMIT) {
    return "";
  }

  if (file.type.startsWith("image/")) {
    try {
      return await generateImageThumbnail(file, IMAGE_THUMBNAIL_MAX_SIZE);
    } catch {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
  }

  if (file.type.startsWith("application/pdf")) {
    const scale = calculateScaleFromFileSize(file.size);

    const chunk = file.slice(0, Math.min(LINEARIZED_PREFIX_BYTES, file.size));
    const arrayBuffer = await chunk.arrayBuffer();

    try {
      return await generatePDFThumbnail(
        arrayBuffer,
        scale,
        getPdfAccess(file)?.password,
      );
    } catch {

      try {
        const fullArrayBuffer = await getDocumentBytes(file);
        return await generatePDFThumbnail(
          fullArrayBuffer,
          scale,
          getPdfAccess(file)?.password,
        );
      } catch (error) {
        reportThumbnailFailure(file, error);
        return "";
      }
    }
  }

  return "";
}

export async function generateThumbnailWithMetadata(
  file: File,
  applyRotation: boolean = true,
): Promise<ThumbnailWithMetadata> {
  
  if (!file.type.startsWith("application/pdf")) {
    const thumbnail = await generateThumbnailForFile(file);
    return { thumbnail, pageCount: 0 };
  }

  const scale = calculateScaleFromFileSize(file.size);

  if (file.size >= LARGE_PDF_PARSE_LIMIT) {

    try {
      if (!getPdfAccess(file) && (await looksEncryptedFromTrailer(file))) {
        return { thumbnail: "", pageCount: 1, isEncrypted: true };
      }
      const chunk = await file.slice(0, LINEARIZED_PREFIX_BYTES).arrayBuffer();
      const result = await renderPdfThumbnailPdfium(
        chunk,
        scale,
        applyRotation,
        false,
        getPdfAccess(file)?.password,
      );
      if (result.isEncrypted) {
        return { thumbnail: "", pageCount: 1, isEncrypted: true };
      }
      return {
        thumbnail: result.thumbnail,
        pageCount: result.pageCount,
        pageRotations: result.pageRotations,
        pageDimensions: result.pageDimensions,
      };
    } catch (error) {
      reportThumbnailFailure(file, error);
      return { thumbnail: "", pageCount: 0 };
    }
  }

  try {
    const arrayBuffer = await getDocumentBytes(file);

    const result = await renderPdfThumbnailPdfium(
      arrayBuffer,
      scale,
      applyRotation,
      true,
      getPdfAccess(file)?.password,
    );

    if (result.isEncrypted) {
      return {
        thumbnail: "",
        pageCount: 1,
        isEncrypted: true,
      };
    }

    return {
      thumbnail: result.thumbnail,
      pageCount: result.pageCount,
      pageRotations: result.pageRotations,
      pageDimensions: result.pageDimensions,
    };
  } catch (error) {
    reportThumbnailFailure(file, error);
    return { thumbnail: "", pageCount: 1 };
  }
}

export async function generateThumbnailPairWithMetadata(file: File): Promise<{
  unrotated: ThumbnailWithMetadata;
  rotated: ThumbnailWithMetadata;
}> {
  const scale = calculateScaleFromFileSize(file.size);
  const isLarge = file.size >= LARGE_PDF_PARSE_LIMIT;
  let parsedBytes = 0;
  try {

    if (
      isLarge &&
      !getPdfAccess(file) &&
      (await looksEncryptedFromTrailer(file))
    ) {
      const encrypted: ThumbnailWithMetadata = {
        thumbnail: "",
        pageCount: 1,
        isEncrypted: true,
      };
      return { unrotated: encrypted, rotated: { ...encrypted } };
    }
    const buffer = isLarge
      ? await file.slice(0, LINEARIZED_PREFIX_BYTES).arrayBuffer()
      : await getDocumentBytes(file);
    parsedBytes = buffer.byteLength;
    const pair = await renderPdfThumbnailPairPdfium(
      buffer,
      scale,
      !isLarge,
      getPdfAccess(file)?.password,
    );

    const toPublic = (r: PdfiumRenderResult): ThumbnailWithMetadata =>
      r.isEncrypted
        ? { thumbnail: "", pageCount: 1, isEncrypted: true }
        : {
            thumbnail: r.thumbnail,
            pageCount: r.pageCount,
            pageRotations: r.pageRotations,
            pageDimensions: r.pageDimensions,
          };
    return {
      unrotated: toPublic(pair.unrotated),
      rotated: toPublic(pair.rotated),
    };
  } catch (error) {
    reportThumbnailFailure(file, error);

    const isDamaged =
      !isLarge &&
      parsedBytes === file.size &&
      isDamagedPdfError(error) &&
      !(await looksEncryptedFromTrailer(file).catch(() => true));
    return {
      unrotated: { thumbnail: "", pageCount: 0, isDamaged },
      rotated: { thumbnail: "", pageCount: 0, isDamaged },
    };
  }
}
