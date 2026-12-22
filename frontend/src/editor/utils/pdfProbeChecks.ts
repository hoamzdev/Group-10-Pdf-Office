
import type { WrappedPdfiumModule } from "@embedpdf/pdfium";
import type { PdfAccess } from "@editor/services/pdfAccessService";
import {
  readPdfiumSignatures,
  type PdfSignatureInfo,
} from "@editor/utils/pdfiumSignatures";

export interface PdfProbeDetails {
  signatures: PdfSignatureInfo[];
}

export type PdfProbeDetailKey = keyof PdfProbeDetails;

export interface OpenedPdf {
  module: WrappedPdfiumModule;
  document: number;
  file: { pointer: number; length: number };
}

type BackgroundChecks = {
  [K in PdfProbeDetailKey]: {
    after: (access: PdfAccess) => boolean;
    run: (pdf: OpenedPdf) => Promise<PdfProbeDetails[K]>;
  };
};

export const backgroundChecks: BackgroundChecks = {
  signatures: {
    after: (access) => access.signed,
    run: ({ module, document, file }) =>
      readPdfiumSignatures(module, document, file),
  },
};

const detailKeys = Object.keys(backgroundChecks) as PdfProbeDetailKey[];

export function backgroundChecksAfter(access: PdfAccess): PdfProbeDetailKey[] {
  return detailKeys.filter((key) => backgroundChecks[key].after(access));
}

export async function runBackgroundCheck<K extends PdfProbeDetailKey>(
  key: K,
  pdf: OpenedPdf,
): Promise<Partial<PdfProbeDetails>> {
  const details: Partial<PdfProbeDetails> = {};
  details[key] = await backgroundChecks[key].run(pdf);
  return details;
}
