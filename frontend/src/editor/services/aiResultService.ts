import type { AiArtifact } from "@editor/services/aiService";
import { zipFileService } from "@editor/services/zipFileService";
import { detectFileExtension } from "@editor/utils/fileUtils";

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  zip: "application/zip",
  cbz: "application/vnd.comicbook+zip",
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  tiff: "image/tiff",
  tif: "image/tiff",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  json: "application/json",
  md: "text/markdown",
  markdown: "text/markdown",
  txt: "text/plain",
  xml: "application/xml",
  html: "text/html",
  htm: "text/html",
  rtf: "application/rtf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

function hasBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((value, i) => bytes[i] === value);
}

function replaceExtension(filename: string, ext: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? `${filename.slice(0, dot)}.${ext}` : `${filename}.${ext}`;
}

export async function prepareAiResult(artifact: AiArtifact): Promise<{
  files: File[];
  archive: File | null;
}> {
  if (artifact.base64.length > 42 * 1024 * 1024) {
    throw new Error("AI result is too large to preview.");
  }
  const bytes = Uint8Array.from(atob(artifact.base64), (char) =>
    char.charCodeAt(0),
  );
  const ext = detectFileExtension(artifact.filename);
  const isPdfBytes = hasBytes(bytes, [0x25, 0x50, 0x44, 0x46]);
  const isPngBytes = hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47]);
  const isJpegBytes = hasBytes(bytes, [0xff, 0xd8, 0xff]);
  const isZipArchive =
    ext === "zip" ||
    ext === "cbz" ||
    (artifact.mediaType === "application/zip" &&
      ext !== "docx" &&
      ext !== "pptx" &&
      ext !== "xlsx");

  if (artifact.mediaType === "application/pdf" || (isPdfBytes && ext === "pdf")) {
    const file = new File([bytes], artifact.filename, {
      type: "application/pdf",
    });
    return { files: [file], archive: null };
  }

  if (isZipArchive) {
    // Handle single-page image responses that arrived labeled as .zip.
    if (isPngBytes || isJpegBytes) {
      const targetExt = isPngBytes ? "png" : "jpg";
      const file = new File([bytes], replaceExtension(artifact.filename, targetExt), {
        type: isPngBytes ? "image/png" : "image/jpeg",
      });
      return { files: [file], archive: null };
    }
    const archiveType =
      ext === "cbz" ? "application/vnd.comicbook+zip" : "application/zip";
    const archive = new File([bytes], artifact.filename, { type: archiveType });

    if (ext === "zip") {
      const pdfResult = await zipFileService.extractPdfFiles(archive);
      if (
        pdfResult.success &&
        pdfResult.extractedFiles.length > 0 &&
        pdfResult.errors.length === 0
      ) {
        return { files: pdfResult.extractedFiles, archive };
      }
    }

    const allResult = await zipFileService.extractAllFiles(archive);
    if (!allResult.success || allResult.extractedFiles.length === 0) {
      throw new Error(
        "Could not prepare the result files for preview. Please try again.",
      );
    }
    const sorted = [...allResult.extractedFiles].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
    return { files: sorted, archive };
  }

  const resolvedType =
    artifact.mediaType && artifact.mediaType !== "application/octet-stream"
      ? artifact.mediaType
      : (MIME_BY_EXTENSION[ext] ?? "application/octet-stream");
  const file = new File([bytes], artifact.filename, { type: resolvedType });
  return { files: [file], archive: null };
}
