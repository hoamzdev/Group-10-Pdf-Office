import {
  getPdfiumModule,
  openRawDocumentSafe,
  closeRawDocument,
  saveRawDocument,
  importPages,
  setPageRotation,
  degreesToPdfiumRotation,
  addNewPage,
} from "@editor/services/pdfiumService";
import { downloadFileWithPolicy } from "@editor/services/exportWithPolicy";
import { PDFDocument, PDFPage } from "@editor/types/pageEditor";

const A4_WIDTH = 595.276;
const A4_HEIGHT = 841.89;

export interface ExportOptions {
  selectedOnly?: boolean;
  filename?: string;
}

export class PDFExportService {
  
  async exportPDF(
    pdfDocument: PDFDocument,
    selectedPageIds: string[] = [],
    options: ExportOptions = {},
  ): Promise<{ blob: Blob; filename: string }> {
    const { selectedOnly = false, filename } = options;

    try {
      const pagesToExport =
        selectedOnly && selectedPageIds.length > 0
          ? pdfDocument.pages.filter((page) =>
              selectedPageIds.includes(page.id),
            )
          : pdfDocument.pages;

      if (pagesToExport.length === 0) {
        throw new Error("No pages to export");
      }

      const originalPDFBytes = await pdfDocument.file.arrayBuffer();
      const blob = await this.createSingleDocument(
        originalPDFBytes,
        pagesToExport,
      );
      const exportFilename = this.generateFilename(
        filename || pdfDocument.name,
      );

      return { blob, filename: exportFilename };
    } catch (error) {
      console.error("PDF export error:", error);
      throw new Error(
        `Failed to export PDF: ${error instanceof Error ? error.message : "Unknown error"}`,
        { cause: error },
      );
    }
  }

  async exportPDFMultiFile(
    pdfDocument: PDFDocument,
    sourceFiles: Map<string, File>,
    selectedPageIds: string[] = [],
    options: ExportOptions = {},
  ): Promise<{ blob: Blob; filename: string }> {
    const { selectedOnly = false, filename } = options;

    try {
      const pagesToExport =
        selectedOnly && selectedPageIds.length > 0
          ? pdfDocument.pages.filter((page) =>
              selectedPageIds.includes(page.id),
            )
          : pdfDocument.pages;

      if (pagesToExport.length === 0) {
        throw new Error("No pages to export");
      }

      const blob = await this.createMultiSourceDocument(
        sourceFiles,
        pagesToExport,
      );
      const exportFilename = this.generateFilename(
        filename || pdfDocument.name,
      );

      return { blob, filename: exportFilename };
    } catch (error) {
      console.error("Multi-file PDF export error:", error);
      throw new Error(
        `Failed to export PDF: ${error instanceof Error ? error.message : "Unknown error"}`,
        { cause: error },
      );
    }
  }

  private async createMultiSourceDocument(
    sourceFiles: Map<string, File>,
    pages: PDFPage[],
  ): Promise<Blob> {
    const m = await getPdfiumModule();

    const destDocPtr = m.FPDF_CreateNewDocument();
    if (!destDocPtr)
      throw new Error("PDFium: failed to create destination document");

    const loadedDocs = new Map<string, number>();

    try {
      for (const [fileId, file] of sourceFiles) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const docPtr = await openRawDocumentSafe(arrayBuffer);
          loadedDocs.set(fileId, docPtr);
        } catch (error) {
          console.warn(`Failed to load source file ${fileId}:`, error);
        }
      }

      let insertIdx = 0;
      for (const page of pages) {
        if (page.isBlankPage || page.originalPageNumber === -1) {
          await addNewPage(
            destDocPtr,
            insertIdx,
            page.blankSize?.width ?? A4_WIDTH,
            page.blankSize?.height ?? A4_HEIGHT,
          );
          
          await setPageRotation(
            destDocPtr,
            insertIdx,
            degreesToPdfiumRotation(page.rotation),
          );
          insertIdx++;
          continue;
        }

        const srcDocPtr = page.originalFileId
          ? loadedDocs.get(page.originalFileId)
          : undefined;
        if (srcDocPtr == null) {
          throw new Error(
            `[PDFExport] no source document for page ${page.pageNumber} (fileId=${page.originalFileId})`,
          );
        }
        const srcPageCount = m.FPDF_GetPageCount(srcDocPtr);
        const sourcePageIndex = page.originalPageNumber - 1;
        if (sourcePageIndex < 0 || sourcePageIndex >= srcPageCount) {
          throw new Error(
            `[PDFExport] page ${page.originalPageNumber} out of range for fileId=${page.originalFileId} (${srcPageCount} pages)`,
          );
        }

        const pageRange = String(sourcePageIndex + 1);
        const imported = await importPages(
          destDocPtr,
          srcDocPtr,
          pageRange,
          insertIdx,
        );
        if (!imported) {
          throw new Error(
            `[PDFExport] importPages failed for fileId=${page.originalFileId} pageRange=${pageRange}`,
          );
        }
        
        await setPageRotation(
          destDocPtr,
          insertIdx,
          degreesToPdfiumRotation(page.rotation),
        );
        insertIdx++;
      }

      const resultBuf = await saveRawDocument(destDocPtr);
      return new Blob([resultBuf], { type: "application/pdf" });
    } finally {
      
      for (const docPtr of loadedDocs.values()) {
        await closeRawDocument(docPtr);
      }
      m.FPDF_CloseDocument(destDocPtr);
    }
  }

  private async createSingleDocument(
    sourceData: ArrayBuffer,
    pages: PDFPage[],
  ): Promise<Blob> {
    const m = await getPdfiumModule();

    const srcDocPtr = await openRawDocumentSafe(sourceData);
    const destDocPtr = m.FPDF_CreateNewDocument();
    if (!destDocPtr) {
      await closeRawDocument(srcDocPtr);
      throw new Error("PDFium: failed to create destination document");
    }

    try {
      const srcPageCount = m.FPDF_GetPageCount(srcDocPtr);

      let insertIdx = 0;

      for (const page of pages) {
        if (page.isBlankPage || page.originalPageNumber === -1) {
          await addNewPage(
            destDocPtr,
            insertIdx,
            page.blankSize?.width ?? A4_WIDTH,
            page.blankSize?.height ?? A4_HEIGHT,
          );
          
          await setPageRotation(
            destDocPtr,
            insertIdx,
            degreesToPdfiumRotation(page.rotation),
          );
          insertIdx++;
          continue;
        }

        const sourcePageIndex = page.originalPageNumber - 1;
        if (sourcePageIndex < 0 || sourcePageIndex >= srcPageCount) {
          throw new Error(
            `[PDFExport] page ${page.originalPageNumber} out of range (${srcPageCount} pages)`,
          );
        }
        const pageRange = String(sourcePageIndex + 1);
        const imported = await importPages(
          destDocPtr,
          srcDocPtr,
          pageRange,
          insertIdx,
        );
        if (!imported) {
          throw new Error(
            `[PDFExport] importPages failed for page ${page.originalPageNumber} pageRange=${pageRange}`,
          );
        }
        
        await setPageRotation(
          destDocPtr,
          insertIdx,
          degreesToPdfiumRotation(page.rotation),
        );
        insertIdx++;
      }

      const resultBuf = await saveRawDocument(destDocPtr);
      return new Blob([resultBuf], { type: "application/pdf" });
    } finally {
      await closeRawDocument(srcDocPtr);
      m.FPDF_CloseDocument(destDocPtr);
    }
  }

  private generateFilename(originalName: string): string {
    const baseName = originalName.replace(/\.pdf$/i, "");
    return `${baseName}.pdf`;
  }

  downloadFile(blob: Blob, filename: string): void {
    void downloadFileWithPolicy({ data: blob, filename });
  }

  async downloadAsZip(blobs: Blob[], filenames: string[]): Promise<void> {
    blobs.forEach((blob, index) => {
      setTimeout(() => {
        this.downloadFile(blob, filenames[index]);
      }, index * 500);
    });
  }

  validateExport(
    pdfDocument: PDFDocument,
    selectedPageIds: string[],
    selectedOnly: boolean,
  ): string[] {
    const errors: string[] = [];

    if (selectedOnly && selectedPageIds.length === 0) {
      errors.push("No pages selected for export");
    }

    if (pdfDocument.pages.length === 0) {
      errors.push("No pages available to export");
    }

    const pagesToExport = selectedOnly
      ? pdfDocument.pages.filter((page) => selectedPageIds.includes(page.id))
      : pdfDocument.pages;

    if (pagesToExport.length === 0) {
      errors.push("No valid pages to export after applying filters");
    }

    return errors;
  }

  getExportInfo(
    pdfDocument: PDFDocument,
    selectedPageIds: string[],
    selectedOnly: boolean,
  ): {
    pageCount: number;
    splitCount: number;
    estimatedSize: string;
  } {
    const pagesToExport = selectedOnly
      ? pdfDocument.pages.filter((page) => selectedPageIds.includes(page.id))
      : pdfDocument.pages;

    const splitCount = pagesToExport.reduce((count, page) => {
      return count + (page.splitAfter ? 1 : 0);
    }, 1);

    const avgPageSize = pdfDocument.file.size / pdfDocument.totalPages;
    const estimatedBytes = avgPageSize * pagesToExport.length;
    const estimatedSize = this.formatFileSize(estimatedBytes);

    return {
      pageCount: pagesToExport.length,
      splitCount,
      estimatedSize,
    };
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }
}

export const pdfExportService = new PDFExportService();
