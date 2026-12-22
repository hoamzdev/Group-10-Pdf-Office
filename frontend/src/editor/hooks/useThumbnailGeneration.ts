import { useCallback } from "react";
import {
  thumbnailGenerationService,
  type ThumbnailResult,
} from "@editor/services/thumbnailGenerationService";
import { getDocumentBytes } from "@editor/services/documentBytesCache";
import { createQuickKey, isHVHFile } from "@editor/types/fileContext";
import { FileId } from "@editor/types/file";

interface ThumbnailRequest {
  pageId: string;
  file: File;
  pageNumber: number;
  resolve: (thumbnail: string | null) => void;
  reject: (error: Error) => void;
}

const requestQueue: ThumbnailRequest[] = [];
let isProcessingQueue = false;
let batchTimer: number | null = null;

const activeRequests = new Map<string, Promise<string | null>>();

const BATCH_SIZE = 10; 
const BATCH_DELAY = 50; 
const PRIORITY_BATCH_DELAY = 10;

async function processRequestQueue() {
  if (isProcessingQueue || requestQueue.length === 0) {
    return;
  }

  isProcessingQueue = true;

  try {
    while (requestQueue.length > 0) {
      
      requestQueue.sort((a, b) => a.pageNumber - b.pageNumber);

      const batchSize = Math.min(BATCH_SIZE, requestQueue.length);
      const batch = requestQueue.splice(0, batchSize);

      const fileGroups = new Map<File, ThumbnailRequest[]>();

      const uncachedRequests: ThumbnailRequest[] = [];

      for (const request of batch) {
        const cached = thumbnailGenerationService.getThumbnailFromCache(
          request.pageId,
        );
        if (cached) {
          request.resolve(cached);
        } else {
          uncachedRequests.push(request);

          if (!fileGroups.has(request.file)) {
            fileGroups.set(request.file, []);
          }
          fileGroups.get(request.file)!.push(request);
        }
      }

      for (const [file, requests] of fileGroups) {
        if (requests.length === 0) continue;

        try {
          const pageNumbers = requests.map((req) => req.pageNumber);

          const arrayBuffer = await getDocumentBytes(file);

          const fileId = isHVHFile(file)
            ? file.fileId
            : (createQuickKey(file) as FileId);

          const results = await thumbnailGenerationService.generateThumbnails(
            fileId,
            arrayBuffer,
            pageNumbers,
            { scale: 1.0, quality: 0.8, batchSize: BATCH_SIZE },
            (_progress) => {
              // Optional: Could emit progress events here for UI feedback
            },
          );

          for (const request of requests) {
            const result = results.find(
              (r) => r.pageNumber === request.pageNumber,
            );

            if (result && result.success && result.thumbnail) {
              thumbnailGenerationService.addThumbnailToCache(
                request.pageId,
                result.thumbnail,
              );
              request.resolve(result.thumbnail);
            } else {
              console.warn(`No result for page ${request.pageNumber}`);
              request.resolve(null);
            }
          }
        } catch (error) {
          console.warn(
            `Batch thumbnail generation failed for ${requests.length} pages:`,
            error,
          );
          
          requests.forEach((request) => request.reject(error as Error));
        }
      }
    }
  } finally {
    isProcessingQueue = false;
  }
}

export function useThumbnailGeneration() {
  const generateThumbnails = useCallback(
    async (
      fileId: FileId,
      pdfArrayBuffer: ArrayBuffer,
      pageNumbers: number[],
      options: {
        scale?: number;
        quality?: number;
        batchSize?: number;
        parallelBatches?: number;
      } = {},
      onProgress?: (progress: {
        completed: number;
        total: number;
        thumbnails: ThumbnailResult[];
      }) => void,
    ) => {
      return thumbnailGenerationService.generateThumbnails(
        fileId,
        pdfArrayBuffer,
        pageNumbers,
        options,
        onProgress,
      );
    },
    [],
  );

  const addThumbnailToCache = useCallback(
    (pageId: string, thumbnail: string) => {
      thumbnailGenerationService.addThumbnailToCache(pageId, thumbnail);
    },
    [],
  );

  const getThumbnailFromCache = useCallback((pageId: string): string | null => {
    return thumbnailGenerationService.getThumbnailFromCache(pageId);
  }, []);

  const getCacheStats = useCallback(() => {
    return thumbnailGenerationService.getCacheStats();
  }, []);

  const stopGeneration = useCallback(() => {
    thumbnailGenerationService.stopGeneration();
  }, []);

  const destroyThumbnails = useCallback(() => {
    
    if (batchTimer) {
      clearTimeout(batchTimer);
      batchTimer = null;
    }

    requestQueue.length = 0;
    activeRequests.clear();
    isProcessingQueue = false;

    thumbnailGenerationService.destroy();
  }, []);

  const clearPDFCacheForFile = useCallback((fileId: FileId) => {
    thumbnailGenerationService.clearPDFCacheForFile(fileId);
  }, []);

  const requestThumbnail = useCallback(
    async (
      pageId: string,
      file: File,
      pageNumber: number,
    ): Promise<string | null> => {
      
      const cached = thumbnailGenerationService.getThumbnailFromCache(pageId);
      if (cached) {
        return cached;
      }

      const activeRequest = activeRequests.get(pageId);
      if (activeRequest) {
        return activeRequest;
      }

      const requestPromise = new Promise<string | null>((resolve, reject) => {
        requestQueue.push({
          pageId,
          file,
          pageNumber,
          resolve: (result: string | null) => {
            activeRequests.delete(pageId);
            resolve(result);
          },
          reject: (error: Error) => {
            activeRequests.delete(pageId);
            reject(error);
          },
        });

        if (batchTimer) {
          clearTimeout(batchTimer);
        }

        const isFirstBatch =
          requestQueue.length <= BATCH_SIZE &&
          requestQueue.every((req) => req.pageNumber <= BATCH_SIZE);
        const delay = isFirstBatch ? PRIORITY_BATCH_DELAY : BATCH_DELAY;

        batchTimer = window.setTimeout(() => {
          processRequestQueue().catch((error) => {
            console.error("Error processing thumbnail request queue:", error);
          });
          batchTimer = null;
        }, delay);
      });

      activeRequests.set(pageId, requestPromise);

      return requestPromise;
    },
    [],
  );

  return {
    generateThumbnails,
    addThumbnailToCache,
    getThumbnailFromCache,
    getCacheStats,
    stopGeneration,
    destroyThumbnails,
    clearPDFCacheForFile,
    requestThumbnail,
  };
}
