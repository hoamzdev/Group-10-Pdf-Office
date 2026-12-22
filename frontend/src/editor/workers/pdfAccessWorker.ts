
import {
  init,
  type PdfiumModule,
  type WrappedPdfiumModule,
} from "@embedpdf/pdfium";
import { readPdfiumAccess } from "@editor/utils/pdfiumAccess";
import {
  backgroundChecksAfter,
  runBackgroundCheck,
  type PdfProbeDetails,
} from "@editor/utils/pdfProbeChecks";
import type { PdfAccess } from "@editor/services/pdfAccessService";

export interface PdfAccessRequest {
  file: Blob;
  password: string;
  runBackgroundChecks: boolean;
  wasmUrl: string;
  wasmModule: WebAssembly.Module | null;
}

export interface PdfAccessWarmup {
  warmup: true;
  wasmUrl: string;
  wasmModule: WebAssembly.Module | null;
}

export type PdfAccessResponse =
  | { access: PdfAccess; background: boolean }
  | { details: Partial<PdfProbeDetails> }
  | { done: true }
  | { error: string; code?: number };

let pdfium: Promise<WrappedPdfiumModule> | undefined;

async function loadPdfium(
  request: PdfAccessRequest | PdfAccessWarmup,
): Promise<WrappedPdfiumModule> {
  let rejectInstantiation!: (error: unknown) => void;
  const instantiationFailed = new Promise<never>((_, reject) => {
    rejectInstantiation = reject;
  });
  const options: Partial<PdfiumModule> & {
    wasmBinary?: ArrayBuffer;
    instantiateWasm?: (
      imports: WebAssembly.Imports,
      ready: (
        instance: WebAssembly.Instance,
        module: WebAssembly.Module,
      ) => void,
    ) => void;
  } = {};
  const precompiled = request.wasmModule;
  if (precompiled) {
    options.instantiateWasm = (imports, ready) => {
      void WebAssembly.instantiate(precompiled, imports)
        .then((instance) => ready(instance, precompiled))
        .catch(rejectInstantiation);
    };
  } else {
    const response = await fetch(request.wasmUrl);
    if (!response.ok) throw new Error("Unable to load PDF security reader");
    options.wasmBinary = await response.arrayBuffer();
  }
  const module = await Promise.race([init(options), instantiationFailed]);
  module.PDFiumExt_Init();
  return module;
}

function heap(module: WrappedPdfiumModule): Uint8Array {
  return (module.pdfium as typeof module.pdfium & { HEAPU8: Uint8Array })
    .HEAPU8;
}

async function copyIntoHeap(
  module: WrappedPdfiumModule,
  file: Blob,
  pointer: number,
) {
  const reader = file.stream().getReader();
  let offset = pointer;
  for (
    let chunk = await reader.read();
    !chunk.done;
    chunk = await reader.read()
  ) {
    heap(module).set(chunk.value, offset);
    offset += chunk.value.length;
  }
}

self.onmessage = async ({
  data,
}: MessageEvent<PdfAccessRequest | PdfAccessWarmup>) => {
  if ("warmup" in data) {
    pdfium ??= loadPdfium(data);
    await pdfium.catch(() => {
      pdfium = undefined;
    });
    return;
  }
  try {
    pdfium ??= loadPdfium(data);
    const module = await pdfium.catch((error: unknown) => {
      pdfium = undefined;
      throw error;
    });
    const length = data.file.size;
    const pointer = module.pdfium.wasmExports.malloc(Math.max(length, 1));
    if (!pointer) throw new Error("Unable to allocate memory for this PDF");
    try {
      await copyIntoHeap(module, data.file, pointer);
      const document = module.FPDF_LoadMemDocument(
        pointer,
        length,
        data.password,
      );
      if (!document) {
        self.postMessage({
          error: "Unable to open PDF",
          code: module.FPDF_GetLastError(),
        } satisfies PdfAccessResponse);
        return;
      }
      try {
        const access = readPdfiumAccess(module, document, data.password);
        if (access.encrypted && data.password !== "") {
          const empty = module.FPDF_LoadMemDocument(pointer, length, "");
          if (empty) module.FPDF_CloseDocument(empty);
          else if (module.FPDF_GetLastError() !== 4)
            throw new Error("Unable to verify the PDF opening password");
          access.requiresOpeningPassword = !empty;
        }
        const background = data.runBackgroundChecks
          ? backgroundChecksAfter(access)
          : [];
        self.postMessage({
          access,
          background: background.length > 0,
        } satisfies PdfAccessResponse);
        if (background.length === 0) return;
        const pdf = { module, document, file: { pointer, length } };
        for (const key of background) {
          const details = await runBackgroundCheck(key, pdf).catch(() => null);
          if (details)
            self.postMessage({ details } satisfies PdfAccessResponse);
        }
        self.postMessage({ done: true } satisfies PdfAccessResponse);
      } finally {
        module.FPDF_CloseDocument(document);
      }
    } finally {
      heap(module).fill(0, pointer, pointer + length);
      module.pdfium.wasmExports.free(pointer);
    }
  } catch {
    self.postMessage({
      error: "Unable to inspect PDF security locally",
    } satisfies PdfAccessResponse);
  }
};
