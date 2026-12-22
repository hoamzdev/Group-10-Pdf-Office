

import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";

type PdfJsModule = typeof import("pdfjs-dist/legacy/build/pdf.mjs");

let pdfJsPromise: Promise<PdfJsModule> | null = null;

function loadPdfJs(): Promise<PdfJsModule> {
  pdfJsPromise ??= import("pdfjs-dist/legacy/build/pdf.mjs").catch((cause) => {

    pdfJsPromise = null;
    throw cause;
  });
  return pdfJsPromise;
}

export class PdfOpenTimeout extends Error {
  constructor(timeoutMs: number) {
    super(`PDF did not open within ${timeoutMs}ms`);
    this.name = "PdfOpenTimeout";
  }
}

class PDFWorkerManager {
  private static instance: PDFWorkerManager;
  private activeDocuments = new Set<PDFDocumentProxy>();
  private destroyingDocuments = new WeakSet<PDFDocumentProxy>();
  private workerCount = 0;
  private maxWorkers = 10; 
  private workerReady: Promise<void> | null = null;

  static getInstance(): PDFWorkerManager {
    if (!PDFWorkerManager.instance) {
      PDFWorkerManager.instance = new PDFWorkerManager();
    }
    return PDFWorkerManager.instance;
  }

  private ensureWorker(): Promise<void> {
    this.workerReady ??= loadPdfJs()
      .then(({ GlobalWorkerOptions }) => {
        GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        (GlobalWorkerOptions as { docBaseUrl?: string }).docBaseUrl = undefined;
      })
      .catch((cause) => {
        
        this.workerReady = null;
        throw cause;
      });
    return this.workerReady;
  }

  async createDocument(
    data: ArrayBuffer | Uint8Array | string | { data: ArrayBuffer },
    options: {
      disableAutoFetch?: boolean;
      disableStream?: boolean;
      stopAtErrors?: boolean;
      verbosity?: number;
      signal?: { cancelled: boolean };
      
      openTimeoutMs?: number;
    } = {},
  ): Promise<PDFDocumentProxy> {
    
    if (this.activeDocuments.size >= this.maxWorkers) {
      await this.waitForAvailableWorker(options.signal);
    }

    let pdfData: string | { data: ArrayBuffer | Uint8Array };
    if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
      pdfData = { data };
    } else if (typeof data === "string") {
      pdfData = data; 
    } else if (data && typeof data === "object" && "data" in data) {
      pdfData = data; 
    } else {
      pdfData = data; 
    }

    const openTimeoutMs = options.openTimeoutMs;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let timedOut = false;
    const deadline =
      openTimeoutMs === undefined
        ? null
        : new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              timedOut = true;
              reject(new PdfOpenTimeout(openTimeoutMs));
            }, openTimeoutMs);
          });

    let loadingTask: ReturnType<PdfJsModule["getDocument"]> | null = null;
    try {
      const prepare = (async () => {
        const [{ getDocument }] = await Promise.all([
          loadPdfJs(),
          this.ensureWorker(),
        ]);
        if (timedOut && openTimeoutMs !== undefined) {
          throw new PdfOpenTimeout(openTimeoutMs);
        }
        return getDocument(
          typeof pdfData === "string"
            ? {
                url: pdfData,
                disableAutoFetch: options.disableAutoFetch ?? true,
                disableStream: options.disableStream ?? true,
                stopAtErrors: options.stopAtErrors ?? false,
                verbosity: options.verbosity ?? 0,
                
                isEvalSupported: false,
              }
            : {
                ...pdfData,
                disableAutoFetch: options.disableAutoFetch ?? true,
                disableStream: options.disableStream ?? true,
                stopAtErrors: options.stopAtErrors ?? false,
                verbosity: options.verbosity ?? 0,
                
                isEvalSupported: false,
              },
        );
      })();
      loadingTask = await (deadline
        ? Promise.race([prepare, deadline])
        : prepare);

      const opened =
        deadline === null
          ? loadingTask.promise
          : Promise.race([loadingTask.promise, deadline]);
      const pdf = await opened;
      this.activeDocuments.add(pdf);
      this.workerCount++;

      return pdf;
    } catch (error) {
      
      if (loadingTask) {
        try {
          void loadingTask.destroy();
        } catch {
          // Ignore errors
        }
      }
      throw error;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async destroyDocument(pdf: PDFDocumentProxy): Promise<void> {
    if (!this.activeDocuments.has(pdf) || this.destroyingDocuments.has(pdf)) {
      return;
    }
    this.destroyingDocuments.add(pdf);
    try {
      await pdf.destroy();
    } catch {
      // Still remove from tracking if destroy fails.
    } finally {
      this.destroyingDocuments.delete(pdf);
      this.activeDocuments.delete(pdf);
      this.workerCount = Math.max(0, this.workerCount - 1);
    }
  }

  async destroyAllDocuments(): Promise<void> {
    const documentsToDestroy = Array.from(this.activeDocuments);
    await Promise.all(
      documentsToDestroy.map((pdf) => this.destroyDocument(pdf)),
    );
  }

  private async waitForAvailableWorker(signal?: {
    cancelled: boolean;
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const checkAvailability = () => {
        if (signal?.cancelled) {
          if (timer !== null) clearTimeout(timer);
          reject(new Error("CANCELLED"));
          return;
        }
        if (this.activeDocuments.size < this.maxWorkers) {
          resolve();
        } else {
          timer = setTimeout(checkAvailability, 100);
        }
      };
      checkAvailability();
    });
  }

  getWorkerStats() {
    return {
      active: this.activeDocuments.size,
      max: this.maxWorkers,
      total: this.workerCount,
    };
  }

  emergencyCleanup(): void {
    
    this.activeDocuments.forEach((pdf) => {
      try {
        void pdf.destroy();
      } catch {
        // Ignore errors
      }
    });

    this.activeDocuments.clear();
    this.workerCount = 0;
  }

  setMaxWorkers(max: number): void {
    this.maxWorkers = Math.max(1, Math.min(max, 15)); 
  }
}

export const pdfWorkerManager = PDFWorkerManager.getInstance();
