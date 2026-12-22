import { hasAcroForm } from "@editor/utils/asciiBytes";
import { runPdfiumScan } from "@editor/services/pdfiumScanQueue";
import { readRawFormType } from "@editor/services/pdfiumService";
import { LARGE_PDF_PARSE_LIMIT } from "@editor/utils/thumbnailUtils";

export async function documentHasFormFields(
  bytes: ArrayBuffer,
  byteLength: number = bytes.byteLength,
): Promise<boolean> {
  if (hasAcroForm(new Uint8Array(bytes))) return true;
  try {
    const { PDFDocument, PDFName } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    return doc.catalog.get(PDFName.of("AcroForm")) !== undefined;
  } catch {
    if (byteLength >= LARGE_PDF_PARSE_LIMIT) return false;
    try {
      const formType = await runPdfiumScan(() => readRawFormType(bytes));
      return formType === null ? true : formType !== 0;
    } catch {
      return false;
    }
  }
}
