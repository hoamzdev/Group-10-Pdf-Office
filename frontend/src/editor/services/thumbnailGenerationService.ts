

import { FileId } from "@editor/types/file";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import {
  openRawDocumentSafe,
  closeRawDocument,
} from "@editor/services/pdfiumService";
import { renderPdfiumPageDataUrl } from "@editor/utils/pdfiumPageRender";

export interface ThumbnailResult {
  pageNumber: number;
  thumbnail: string;
  success: boolean;
  error?: string;
}

interface ThumbnailGenerationOptions {
  scale?: number;
  quality?: number;
  batchSize?: number;
  parallelBatches?: number;
}

interface CachedThumbnail {
  thumbnail: string;
  lastUsed: number;
  sizeBytes: number;
}

interface CachedPDFDocument {
  docPtr: number;
  lastUsed: number;
  refCount: number;
}

export class ThumbnailGenerationService {
  
  private thumbnailCache = new Map<
    FileId | string ,
    CachedThumbnail
  >();
  private maxCacheSizeBytes = 1024 * 1024 * 1024; 
  private currentCacheSize = 0;

  private pdfDocumentCache = new Map<FileId, CachedPDFDocument>();
  private maxPdfCacheSize = 10; 

  constructor(private maxWorkers: number = 10) {
    // PDF rendering requires DOM access, so we use optimized main thread processing
  }

  private async getCachedPDFDocument(
    fileId: FileId,
    pdfArrayBuffer: ArrayBuffer,
  ): Promise<number> {
    const cached = this.pdfDocumentCache.get(fileId);
    if (cached) {
      cached.lastUsed = Date.now();
      cached.refCount++;
      return cached.docPtr;
    }

    while (this.pdfDocumentCache.size >= this.maxPdfCacheSize) {
      this.evictLeastRecentlyUsedPDF();
    }

    const docPtr = await openRawDocumentSafe(
      pdfArrayBuffer,
      getPdfAccess(fileId)?.password,
    );

    this.pdfDocumentCache.set(fileId, {
      docPtr,
      lastUsed: Date.now(),
      refCount: 1,
    });

    return docPtr;
  }

  private releasePDFDocument(fileId: FileId): void {
    const cached = this.pdfDocumentCache.get(fileId);
    if (cached) {
      cached.refCount--;
      // Don't destroy immediately - keep in cache for potential reuse
    }
  }

  private evictLeastRecentlyUsedPDF(): void {
    let oldestEntry: [FileId, CachedPDFDocument] | null = null;
    let oldestTime = Date.now();

    for (const [key, value] of this.pdfDocumentCache.entries()) {
      if (value.lastUsed < oldestTime && value.refCount === 0) {
        oldestTime = value.lastUsed;
        oldestEntry = [key, value];
      }
    }

    if (oldestEntry) {
      void closeRawDocument(oldestEntry[1].docPtr);
      this.pdfDocumentCache.delete(oldestEntry[0]);
    }
  }

  async generateThumbnails(
    fileId: FileId,
    pdfArrayBuffer: ArrayBuffer,
    pageNumbers: number[],
    options: ThumbnailGenerationOptions = {},
    onProgress?: (progress: {
      completed: number;
      total: number;
      thumbnails: ThumbnailResult[];
    }) => void,
  ): Promise<ThumbnailResult[]> {
    
    if (!fileId || typeof fileId !== "string" || fileId.trim() === "") {
      throw new Error("generateThumbnails: fileId must be a non-empty string");
    }

    if (!pdfArrayBuffer || pdfArrayBuffer.byteLength === 0) {
      throw new Error("generateThumbnails: pdfArrayBuffer must not be empty");
    }

    if (!pageNumbers || pageNumbers.length === 0) {
      throw new Error("generateThumbnails: pageNumbers must not be empty");
    }

    const { scale = 0.2, quality = 0.8 } = options;

    return await this.generateThumbnailsMainThread(
      fileId,
      pdfArrayBuffer,
      pageNumbers,
      scale,
      quality,
      onProgress,
    );
  }

  private async generateThumbnailsMainThread(
    fileId: FileId,
    pdfArrayBuffer: ArrayBuffer,
    pageNumbers: number[],
    scale: number,
    quality: number,
    onProgress?: (progress: {
      completed: number;
      total: number;
      thumbnails: ThumbnailResult[];
    }) => void,
  ): Promise<ThumbnailResult[]> {
    const docPtr = await this.getCachedPDFDocument(fileId, pdfArrayBuffer);

    const allResults: ThumbnailResult[] = [];
    let completed = 0;
    const batchSize = 3;

    for (let i = 0; i < pageNumbers.length; i += batchSize) {
      const batch = pageNumbers.slice(i, i + batchSize);

      for (const pageNumber of batch) {
        try {
          const thumbnail = await renderPdfiumPageDataUrl(
            docPtr,
            pageNumber - 1,
            scale,
            { applyRotation: false, format: "jpeg", quality },
          );
          if (!thumbnail) {
            throw new Error(`Could not render page ${pageNumber}`);
          }
          allResults.push({ pageNumber, thumbnail, success: true });
        } catch (error) {
          console.error(
            `Failed to generate thumbnail for page ${pageNumber}:`,
            error,
          );
          allResults.push({
            pageNumber,
            thumbnail: "",
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }

      completed += batch.length;

      if (onProgress) {
        onProgress({
          completed,
          total: pageNumbers.length,
          thumbnails: allResults.slice(-batch.length).filter((r) => r.success),
        });
      }

      await new Promise((resolve) => setTimeout(resolve, 1));
    }

    this.releasePDFDocument(fileId);

    this.cleanupCompletedDocument(fileId);

    return allResults;
  }

  getThumbnailFromCache(pageId: string): string | null {
    const cached = this.thumbnailCache.get(pageId);
    if (cached) {
      cached.lastUsed = Date.now();
      return cached.thumbnail;
    }
    return null;
  }

  addThumbnailToCache(pageId: string, thumbnail: string): void {
    const sizeBytes = thumbnail.length * 2;

    while (
      this.currentCacheSize + sizeBytes > this.maxCacheSizeBytes &&
      this.thumbnailCache.size > 0
    ) {
      this.evictLeastRecentlyUsed();
    }

    this.thumbnailCache.set(pageId, {
      thumbnail,
      lastUsed: Date.now(),
      sizeBytes,
    });

    this.currentCacheSize += sizeBytes;
  }

  private evictLeastRecentlyUsed(): void {
    let oldestEntry: [string, CachedThumbnail] | null = null;
    let oldestTime = Date.now();

    for (const [key, value] of this.thumbnailCache.entries()) {
      if (value.lastUsed < oldestTime) {
        oldestTime = value.lastUsed;
        oldestEntry = [key, value];
      }
    }

    if (oldestEntry) {
      this.thumbnailCache.delete(oldestEntry[0]);
      this.currentCacheSize -= oldestEntry[1].sizeBytes;
    }
  }

  getCacheStats() {
    return {
      size: this.thumbnailCache.size,
      sizeBytes: this.currentCacheSize,
      maxSizeBytes: this.maxCacheSizeBytes,
    };
  }

  stopGeneration(): void {
    // No-op since we removed workers
  }

  clearCache(): void {
    this.thumbnailCache.clear();
    this.currentCacheSize = 0;
  }

  clearPDFCache(): void {
    
    for (const [, cached] of this.pdfDocumentCache) {
      void closeRawDocument(cached.docPtr);
    }
    this.pdfDocumentCache.clear();
  }

  clearPDFCacheForFile(fileId: FileId): void {
    const cached = this.pdfDocumentCache.get(fileId);
    if (cached) {
      void closeRawDocument(cached.docPtr);
      this.pdfDocumentCache.delete(fileId);
    }
  }

  cleanupCompletedDocument(fileId: FileId): void {
    const cached = this.pdfDocumentCache.get(fileId);
    if (cached && cached.refCount <= 0) {
      void closeRawDocument(cached.docPtr);
      this.pdfDocumentCache.delete(fileId);
    }
  }

  destroy(): void {
    this.clearCache();
    this.clearPDFCache();
  }
}

export const thumbnailGenerationService = new ThumbnailGenerationService();
