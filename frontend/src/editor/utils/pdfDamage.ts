import { PdfErrorCode } from "@embedpdf/models";

export function isDamagedPdfError(error: unknown): boolean {
  if (error instanceof DOMException) return false;
  const code = (error as { code?: unknown } | null)?.code;
  return code === PdfErrorCode.NotFound || code === PdfErrorCode.WrongFormat;
}
