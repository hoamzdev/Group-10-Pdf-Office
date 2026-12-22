

import {
  bindPdfAccess,
  getPdfAccess,
  pdfAccessLifetime,
} from "@editor/services/pdfAccessService";
import {
  HVHFileStub,
  FileContextAction,
  FileContextState,
  createNewHVHFileStub,
  createFileId,
  createQuickKey,
  createHVHFile,
  ProcessedFileMetadata,
} from "@editor/types/fileContext";
import { FileId, ToolOperation } from "@editor/types/file";
import { generateThumbnailPairWithMetadata } from "@editor/utils/thumbnailUtils";
import { LARGE_PDF_PARSE_LIMIT } from "@editor/utils/pdfParseLimit";
import {
  beginDamageCheck,
  settleDamageCheck,
} from "@editor/services/pendingDamageChecks";
import { FileLifecycleManager } from "@editor/contexts/file/lifecycle";
import { buildQuickKeySet } from "@editor/contexts/file/fileSelectors";
import { HVHFile } from "@editor/types/fileContext";
import { fileStorage } from "@editor/services/fileStorage";
import { zipFileService } from "@editor/services/zipFileService";
import { FileAnalyzer } from "@editor/services/fileAnalyzer";
import {
  reportBulkAddProgress,
  clearBulkAddProgress,
} from "@editor/services/bulkAddProgress";
import {
  type ReconcilePort,
  reconcileBeforeOpen,
  reconcileOpenFiles,
  sourceLinkForNewFile,
} from "@editor/contexts/file/storedFileReconciler";
const DEBUG = process.env.NODE_ENV === "development";

const STALLED_LOAD_MS = 8000;
const HYDRATION_CONCURRENCY = 2;
let activeHydrations = 0;
const hydrationQueue: Array<() => Promise<void>> = [];

const scheduleMetadataHydration = (task: () => Promise<void>): void => {
  hydrationQueue.push(task);
  
  Promise.resolve().then(drainHydrationQueue);
};

const drainHydrationQueue = (): void => {
  if (activeHydrations >= HYDRATION_CONCURRENCY) {
    return;
  }
  const nextTask = hydrationQueue.shift();
  if (!nextTask) return;

  activeHydrations++;
  nextTask()
    .catch((error) => {
      console.error("[Hydration] Task failed with error:", error);
    })
    .finally(() => {
      activeHydrations--;
      drainHydrationQueue();
    });
};

class SimpleMutex {
  private locked = false;
  private queue: Array<() => void> = [];

  async lock(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.locked = true;
        resolve();
      });
    });
  }

  unlock(): void {
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      next();
    } else {
      this.locked = false;
    }
  }
}

const addFilesMutex = new SimpleMutex();
const libraryLoads = new Map<
  FileId,
  { promise: Promise<HVHFile | undefined>; quickKey?: string }
>();

export function createProcessedFile(
  pageCount: number,
  thumbnail?: string,
  pageRotations?: number[],
  pageDimensions?: Array<{ width: number; height: number }>,
): ProcessedFileMetadata {
  return {
    totalPages: pageCount,
    pages: Array.from({ length: pageCount }, (_, index) => ({
      pageNumber: index + 1,
      thumbnail: index === 0 ? thumbnail : undefined, // Only first page gets thumbnail initially
      rotation: pageRotations?.[index] ?? 0,
      splitBefore: false,
      width: pageDimensions?.[index]?.width,
      height: pageDimensions?.[index]?.height,
    })),
    thumbnailUrl: thumbnail,
    lastProcessed: Date.now(),
  };
}

export async function generateProcessedFileMetadata(
  file: File,
): Promise<ProcessedFileMetadata | undefined> {
  
  if (!file.type.startsWith("application/pdf")) {
    return undefined;
  }

  try {

    const { unrotated: unrotatedResult, rotated: rotatedResult } =
      await generateThumbnailPairWithMetadata(file);

    if (unrotatedResult.isDamaged) {
      return { pages: [], totalPages: 0, isDamaged: true };
    }

    if (
      !unrotatedResult.thumbnail &&
      unrotatedResult.pageCount === 0 &&
      !unrotatedResult.isEncrypted
    ) {
      return undefined;
    }

    const processedFile = createProcessedFile(
      unrotatedResult.pageCount,
      unrotatedResult.thumbnail, // Page thumbnails (unrotated)
      unrotatedResult.pageRotations,
      unrotatedResult.pageDimensions,
    );

    processedFile.thumbnailUrl = rotatedResult.thumbnail;

    processedFile.isEncrypted = Boolean(
      getPdfAccess(file)?.encrypted ||
      unrotatedResult.isEncrypted ||
      rotatedResult.isEncrypted,
    );
    
    processedFile.isDamaged = false;

    return processedFile;
  } catch (error) {
    if (DEBUG)
      console.warn(
        `📄 Failed to generate processedFileMetadata for ${file.name}:`,
        error,
      );
  }

  return undefined;
}

export function createChildStub(
  parentStub: HVHFileStub,
  operation: ToolOperation,
  resultingFile: File,
  thumbnail?: string,
  processedFileMetadata?: ProcessedFileMetadata,
): HVHFileStub {
  const newFileId = createFileId();

  const parentToolHistory = parentStub.toolHistory || [];
  const newToolHistory = [...parentToolHistory, operation];

  const newVersionNumber = (parentStub.versionNumber || 1) + 1;

  const originalFileId = parentStub.originalFileId || parentStub.id;

  const { processedFile: _processedFile, ...parentMetadata } = parentStub;

  const childStub = {
    
    ...parentMetadata,

    id: newFileId,
    versionNumber: newVersionNumber,
    parentFileId: parentStub.id,
    originalFileId: originalFileId,
    toolHistory: newToolHistory,
    createdAt: Date.now(),
    isLeaf: true, // New child is the current leaf node
    name: resultingFile.name,
    size: resultingFile.size,
    type: resultingFile.type,
    lastModified: resultingFile.lastModified,
    thumbnailUrl: thumbnail,

    processedFile: processedFileMetadata,

    isDirty: parentStub.localFilePath ? true : undefined,

    diskConflictAt: undefined,
    diskReloadedAt: undefined,
  };

  if (DEBUG) {
    console.log("[createChildStub] Created child:", {
      childId: newFileId,
      parentId: parentStub.id,
      parentLocalFilePath: parentStub.localFilePath,
      childLocalFilePath: childStub.localFilePath,
      childIsDirty: childStub.isDirty,
      versionNumber: newVersionNumber,
    });
  }

  return childStub;
}

interface AddFileOptions {
  files?: File[];

  filesWithThumbnails?: Array<{
    file: File;
    thumbnail?: string;
    pageCount?: number;
  }>;

  insertAfterPageId?: string;

  selectFiles?: boolean;

  skipWorkspaceDispatch?: boolean;

  autoUnzip?: boolean;
  autoUnzipFileLimit?: number;
  skipAutoUnzip?: boolean; 
  confirmLargeExtraction?: (
    fileCount: number,
    fileName: string,
  ) => Promise<boolean>; 
  allowDuplicates?: boolean;
  skipUploadTracking?: boolean;
  
  derivedFromTool?: boolean;
  
  presetClassification?: {
    labels: string[];
    confidence: HVHFileStub["classificationConfidence"];
  };
  
  folderId?: string;
  
  skipMetadataHydration?: boolean;
}

export async function addFiles(
  options: AddFileOptions,
  stateRef: React.MutableRefObject<FileContextState>,
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  dispatch: React.Dispatch<FileContextAction>,
  lifecycleManager: FileLifecycleManager,
  enablePersistence: boolean = false,
): Promise<HVHFile[]> {
  let ownsImportLock = false;

  try {
    const hvhFileStubs: HVHFileStub[] = [];
    const hvhFiles: HVHFile[] = [];

    const { files = [], allowDuplicates = false } = options;

    const filesToProcess: File[] = [];
    const autoUnzip = options.autoUnzip ?? true; 
    const autoUnzipFileLimit = options.autoUnzipFileLimit ?? 4; 
    const skipAutoUnzip = options.skipAutoUnzip ?? false;
    const confirmLargeExtraction = options.confirmLargeExtraction;

    for (const file of files) {
      
      if (zipFileService.isZipFile(file)) {
        try {
          if (DEBUG)
            console.log(`📄 addFiles: Detected ZIP file: ${file.name}`);

          const containsHtml = await zipFileService.containsHtmlFiles(file);
          if (containsHtml) {
            if (DEBUG)
              console.log(
                `📄 addFiles: ZIP contains HTML, keeping as ZIP: ${file.name}`,
              );
            filesToProcess.push(file);
            continue;
          }

          const extractedFiles = await zipFileService.extractWithPreferences(
            file,
            {
              autoUnzip,
              autoUnzipFileLimit,
              skipAutoUnzip,
              confirmLargeExtraction,
            },
          );

          if (extractedFiles.length === 1 && extractedFiles[0] === file) {
            
            if (DEBUG)
              console.log(
                `📄 addFiles: ZIP not extracted (preferences): ${file.name}`,
              );
          } else {
            
            if (DEBUG)
              console.log(
                `📄 addFiles: Extracted ${extractedFiles.length} files from ZIP: ${file.name}`,
              );
          }

          filesToProcess.push(...extractedFiles);
        } catch (error) {
          console.error(
            `📄 addFiles: Failed to process ZIP file ${file.name}:`,
            error,
          );
          
          filesToProcess.push(file);
        }
      } else {
        
        filesToProcess.push(file);
      }
    }

    if (DEBUG)
      console.log(
        `📄 addFiles: After ZIP processing, ${filesToProcess.length} files to add`,
      );

    const importedQuickKeys = new Set<string>();

    const pendingHydrations: Array<() => Promise<void>> = [];

    const persistPromises: Array<Promise<unknown>> = [];

    const DISPATCH_CHUNK = 5;
    let flushedStubs = 0;
    let flushedHydrations = 0;
    
    const releaseAfterWrite = Boolean(
      options.skipWorkspaceDispatch && options.skipMetadataHydration,
    );

    const flushChunk = (): Array<Promise<unknown>> => {
      const chunkWrites: Array<Promise<unknown>> = [];
      if (hvhFileStubs.length > flushedStubs) {
        const from = flushedStubs;
        const newStubs = hvhFileStubs.slice(from);
        flushedStubs = hvhFileStubs.length;
        if (!options.skipWorkspaceDispatch) {
          dispatch({
            type: "ADD_FILES",
            payload: { hvhFileStubs: newStubs },
          });
        }

        if (enablePersistence) {
          const newFiles = hvhFiles.slice(from);
          for (let i = 0; i < newFiles.length; i++) {
            const sf = newFiles[i];
            const stub = newStubs[i];
            const write = fileStorage
              .storeHVHFile(sf, stub)
              .catch((error) => {
                console.error(
                  "Failed to persist file to storage:",
                  sf.name,
                  error,
                );
              })
              .then(() => {
                if (releaseAfterWrite) filesRef.current.delete(stub.id);
              });
            chunkWrites.push(write);
            persistPromises.push(write);
          }
        }
      }

      while (flushedHydrations < pendingHydrations.length) {
        scheduleMetadataHydration(pendingHydrations[flushedHydrations++]);
      }
      return chunkWrites;
    };

    reportBulkAddProgress(0, filesToProcess.length);
    let scannedCount = 0;

    for (const file of filesToProcess) {
      const isPdf =
        file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      const isEncrypted = isPdf
        ? await FileAnalyzer.isPDFEncrypted(file).catch(() => true)
        : false;
      const quickKey = createQuickKey(file);

      while (true) {
        await addFilesMutex.lock();
        ownsImportLock = true;
        const pendingLoads = allowDuplicates
          ? []
          : [...libraryLoads.values()]
              .filter((pending) => pending.quickKey === quickKey)
              .map((pending) => pending.promise);
        if (pendingLoads.length === 0) break;
        addFilesMutex.unlock();
        ownsImportLock = false;
        await Promise.all(pendingLoads);
      }
      const existingQuickKeys = buildQuickKeySet(stateRef.current.files.byId);
      
      for (const current of filesRef.current.values())
        existingQuickKeys.add(createQuickKey(current));

      if (
        !allowDuplicates &&
        (existingQuickKeys.has(quickKey) || importedQuickKeys.has(quickKey))
      ) {
        reportBulkAddProgress(++scannedCount, filesToProcess.length);
        addFilesMutex.unlock();
        ownsImportLock = false;
        continue;
      }

      const fileId = createFileId();
      filesRef.current.set(fileId, file);

      const fileStub = createNewHVHFileStub(file, fileId);
      if (options.derivedFromTool) fileStub.derivedFromTool = true;
      if (options.presetClassification) {

        fileStub.classificationLabels = options.presetClassification.labels;
        fileStub.classificationConfidence =
          options.presetClassification.confidence;
        fileStub.classificationLocked = true;
      }
      if (options.folderId) {
        fileStub.folderId = options.folderId as HVHFileStub["folderId"];
      }

      if (isPdf) {
        fileStub.processedFile = {
          pages: [],
          isEncrypted,
          requiresOpeningPassword: getPdfAccess(file)?.requiresOpeningPassword,
        };
        bindPdfAccess(file, fileId);
      }

      Object.assign(fileStub, await sourceLinkForNewFile(file));

      if (options.insertAfterPageId !== undefined) {
        fileStub.insertAfterPageId = options.insertAfterPageId;
      }

      if (!allowDuplicates) {
        importedQuickKeys.add(quickKey);
      }
      hvhFileStubs.push(fileStub);

      const hvhFile = createHVHFile(file, fileId);
      hvhFiles.push(hvhFile);

      const hydrate = async () => {
        const targetFile = filesRef.current.get(fileId);
        if (!targetFile) {
          return;
        }

        let processedFileMetadata: ProcessedFileMetadata | undefined;
        let thumbnail: string | undefined;

        if (targetFile.type.startsWith("application/pdf")) {
          if (
            fileStub.processedFile?.isEncrypted &&
            !getPdfAccess(targetFile)
          ) {
            
            processedFileMetadata = fileStub.processedFile;
          } else {
            processedFileMetadata =
              await generateProcessedFileMetadata(targetFile);
            thumbnail = processedFileMetadata?.thumbnailUrl;
          }
        } else {
          try {
            const { generateThumbnailForFile } =
              await import("@editor/utils/thumbnailUtils");
            thumbnail = await generateThumbnailForFile(targetFile);
          } catch (error) {
            console.warn(
              `[addFiles] Thumbnail generation failed for ${fileId}:`,
              error,
            );
          }
        }

        const updates: Partial<HVHFileStub> = {};
        const primaryThumbnail =
          thumbnail ||
          processedFileMetadata?.thumbnailUrl ||
          processedFileMetadata?.pages?.[0]?.thumbnail;

        if (processedFileMetadata) {
          updates.processedFile = processedFileMetadata;
          updates.thumbnailUrl = primaryThumbnail;
        } else if (thumbnail) {
          updates.thumbnailUrl = primaryThumbnail;
        }

        if (primaryThumbnail && primaryThumbnail.startsWith("blob:")) {
          lifecycleManager.trackBlobUrl(primaryThumbnail);
        }

        if (Object.keys(updates).length > 0) {
          lifecycleManager.updateHVHFileStub(fileId, updates, stateRef);
        }

        if (
          primaryThumbnail &&
          enablePersistence &&
          !primaryThumbnail.startsWith("blob:")
        ) {
          try {
            await fileStorage.updateThumbnail(fileId, primaryThumbnail);
          } catch {
            // Non-critical — regenerated lazily on next hover
          }
        }
      };
      if (!options.skipMetadataHydration)
        pendingHydrations.push(trackDamageCheck(fileId, file, hydrate));

      reportBulkAddProgress(++scannedCount, filesToProcess.length);
      const chunkWrites = flushChunk();
      addFilesMutex.unlock();
      ownsImportLock = false;
      if (hvhFileStubs.length % DISPATCH_CHUNK === 0) {

        await Promise.all(chunkWrites);
        await new Promise((resolve) => setTimeout(resolve));
      }
    }

    if (enablePersistence && persistPromises.length > 0) {
      await Promise.all(persistPromises);
    }

    return hvhFiles;
  } finally {
    clearBulkAddProgress();
    
    if (ownsImportLock) addFilesMutex.unlock();
  }
}

export async function consumeFiles(
  inputFileIds: FileId[],
  outputHVHFiles: HVHFile[],
  outputHVHFileStubs: HVHFileStub[],
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  dispatch: React.Dispatch<FileContextAction>,

  options?: { silent?: boolean },
): Promise<FileId[]> {
  if (DEBUG)
    console.log(
      `📄 consumeFiles: Processing ${inputFileIds.length} input files, ${outputHVHFiles.length} output files with pre-created stubs`,
    );

  if (outputHVHFiles.length !== outputHVHFileStubs.length) {
    throw new Error(
      `Mismatch between output files (${outputHVHFiles.length}) and stubs (${outputHVHFileStubs.length})`,
    );
  }

  for (let i = 0; i < outputHVHFiles.length; i++) {
    const hvhFile = outputHVHFiles[i];
    const stub = outputHVHFileStubs[i];

    if (hvhFile.fileId !== stub.id) {
      console.warn(
        `📄 consumeFiles: ID mismatch between HVHFile (${hvhFile.fileId}) and stub (${stub.id})`,
      );
    }

    filesRef.current.set(hvhFile.fileId, hvhFile);

    if (DEBUG)
      console.log(
        `📄 consumeFiles: Stored HVHFile ${hvhFile.name} with ID ${hvhFile.fileId}`,
      );
  }

  await fileStorage.persistVersionedOutputs(
    inputFileIds,
    outputHVHFiles,
    outputHVHFileStubs,
  );

  dispatch({
    type: "CONSUME_FILES",
    payload: {
      inputFileIds,
      outputHVHFileStubs: outputHVHFileStubs,
      silent: options?.silent ?? false,
    },
  });

  if (DEBUG)
    console.log(
      `📄 consumeFiles: Successfully consumed files - removed ${inputFileIds.length} inputs, added ${outputHVHFileStubs.length} outputs`,
    );
  
  return outputHVHFileStubs.map((stub) => stub.id);
}

export async function undoConsumeFiles(
  inputFiles: File[],
  inputHVHFileStubs: HVHFileStub[],
  outputFileIds: FileId[],
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  dispatch: React.Dispatch<FileContextAction>,
  indexedDB?: {
    saveFile: (
      file: File,
      fileId: FileId,
      existingThumbnail?: string,
    ) => Promise<HVHFileStub>;
    deleteFile: (fileId: FileId) => Promise<void>;
    bumpRevision?: () => void;
  } | null,
): Promise<void> {
  if (DEBUG)
    console.log(
      `📄 undoConsumeFiles: Restoring ${inputHVHFileStubs.length} input files, removing ${outputFileIds.length} output files`,
    );

  if (inputFiles.length !== inputHVHFileStubs.length) {
    throw new Error(
      `Mismatch between input files (${inputFiles.length}) and records (${inputHVHFileStubs.length})`,
    );
  }

  const backupFilesRef = new Map(filesRef.current);

  try {
    
    outputFileIds.forEach((id) => filesRef.current.delete(id));
    inputFiles.forEach((file, index) => {
      const record = inputHVHFileStubs[index];
      if (file && record && file.size > 0) {
        filesRef.current.set(record.id, file);
      }
    });

    const stubsWithDirtyMarked = inputHVHFileStubs.map((stub) =>
      stub.localFilePath ? { ...stub, isDirty: true } : stub,
    );

    dispatch({
      type: "UNDO_CONSUME_FILES",
      payload: {
        inputHVHFileStubs: stubsWithDirtyMarked,
        outputFileIds,
      },
    });

    if (indexedDB) {
      outputFileIds.forEach((fileId) => {
        indexedDB.deleteFile(fileId).catch((error) => {
          console.error(
            "📄 undoConsumeFiles: Failed to delete output file from IDB:",
            fileId,
            error,
          );
          
          indexedDB.bumpRevision?.();
        });
      });
    }

    await Promise.all(
      stubsWithDirtyMarked.map((stub) =>
        fileStorage
          .updateFileMetadata(stub.id, {
            isLeaf: true,
            ...(stub.isDirty ? { isDirty: true } : {}),
          })
          .catch((error) => {
            console.warn(
              `📄 undoConsumeFiles: Failed to restore isLeaf for ${stub.id}:`,
              error,
            );
          }),
      ),
    );

    if (DEBUG)
      console.log(
        `📄 undoConsumeFiles: Successfully undone consume operation - restored ${inputHVHFileStubs.length} inputs, removed ${outputFileIds.length} outputs`,
      );
  } catch (error) {
    
    if (DEBUG)
      console.error(
        "📄 undoConsumeFiles: Error during undo, rolling back filesRef",
        error,
      );
    filesRef.current.clear();
    backupFilesRef.forEach((file, id) => {
      filesRef.current.set(id, file);
    });
    throw error; 
  }
}

export function hydrateMetadataFor(
  fileId: FileId,
  hvhFile: HVHFile,
  stateRef: React.MutableRefObject<FileContextState>,
  lifecycleManager: FileLifecycleManager,
): void {
  if (!hvhFile.type.startsWith("application/pdf")) return;
  const lifetime = pdfAccessLifetime(hvhFile);
  const hydrate = async () => {
    if (lifetime.aborted) return;
    const processedFileMetadata =
      await generateProcessedFileMetadata(hvhFile);
    if (!processedFileMetadata || lifetime.aborted) return;

    const currentStub = stateRef.current.files.byId[fileId];
    const updates: Partial<HVHFileStub> = {
      processedFile: {
        ...currentStub?.processedFile,
        ...processedFileMetadata,
      },
    };

    if (!currentStub?.thumbnailUrl && processedFileMetadata.thumbnailUrl) {
      updates.thumbnailUrl = processedFileMetadata.thumbnailUrl;
      if (processedFileMetadata.thumbnailUrl.startsWith("blob:")) {
        lifecycleManager.trackBlobUrl(processedFileMetadata.thumbnailUrl);
      }
    }

    lifecycleManager.updateHVHFileStub(fileId, updates, stateRef);
  };
  scheduleMetadataHydration(trackDamageCheck(fileId, hvhFile, hydrate));
}

function trackDamageCheck(
  fileId: FileId,
  file: File,
  task: () => Promise<void>,
): () => Promise<void> {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf || file.size >= LARGE_PDF_PARSE_LIMIT) return task;
  beginDamageCheck(fileId);
  return () => task().finally(() => settleDamageCheck(fileId));
}

function reconcilePort(
  stateRef: React.MutableRefObject<FileContextState>,
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  lifecycleManager: FileLifecycleManager,
): ReconcilePort {
  return {
    getStub: (fileId) => stateRef.current.files.byId[fileId],
    listStubs: () => Object.values(stateRef.current.files.byId),
    putFile: (fileId, file) =>
      filesRef.current.set(fileId, createHVHFile(file, fileId)),
    updateStub: (fileId, updates) =>
      lifecycleManager.updateHVHFileStub(fileId, updates, stateRef),
    dropFile: (fileId) => lifecycleManager.removeFiles([fileId], stateRef),
    reprocessFile: (fileId) => {
      const file = filesRef.current.get(fileId);
      if (file) {
        hydrateMetadataFor(
          fileId,
          createHVHFile(file, fileId),
          stateRef,
          lifecycleManager,
        );
      }
    },
  };
}

export async function reconcileOpenFilesAt(
  locations: string[],
  stateRef: React.MutableRefObject<FileContextState>,
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  lifecycleManager: FileLifecycleManager,
): Promise<void> {
  await reconcileOpenFiles(
    locations,
    reconcilePort(stateRef, filesRef, lifecycleManager),
  );
}

export async function addHVHFileStubs(
  hvhFileStubs: HVHFileStub[],
  options: { insertAfterPageId?: string; selectFiles?: boolean } = {},
  stateRef: React.MutableRefObject<FileContextState>,
  filesRef: React.MutableRefObject<Map<FileId, File>>,
  dispatch: React.Dispatch<FileContextAction>,
  lifecycleManager: FileLifecycleManager,
): Promise<HVHFile[]> {
  await addFilesMutex.lock();
  let ownsImportLock = true;

  try {
    
    if (hvhFileStubs.length > 0) {
      dispatch({
        type: "SET_PROCESSING",
        payload: { isProcessing: true, progress: 0 },
      });
    }

    const loads: Promise<HVHFile | undefined>[] = [];
    let firstFileDispatched = false;

    for (const stub of hvhFileStubs) {
      const pendingLoad = libraryLoads.get(stub.id);
      if (pendingLoad) {
        loads.push(pendingLoad.promise);
        continue;
      }

      if (stateRef.current.files.byId[stub.id]) {
        const existing = filesRef.current.get(stub.id);
        if (existing)
          loads.push(Promise.resolve(createHVHFile(existing, stub.id)));
        if (DEBUG)
          console.log(
            `📄 Skipping already-loaded HVHFileStub: ${stub.name}`,
          );
        continue;
      }

      const record = { ...stub };

      if (options.insertAfterPageId !== undefined) {
        record.insertAfterPageId = options.insertAfterPageId;
      }

      if (!firstFileDispatched) {
        firstFileDispatched = true;
        dispatch({
          type: "SET_PROCESSING",
          payload: { isProcessing: false, progress: 0 },
        });
      }

      const fileId = stub.id;

      const scheduleMetadataFor = (hvhFile: HVHFile): void =>
        hydrateMetadataFor(fileId, hvhFile, stateRef, lifecycleManager);

      const load = (async () => {

        const stall = setTimeout(
          () =>
            console.error(
              `[Hydration] ${stub.name} (${fileId}) has been loading for ${STALLED_LOAD_MS / 1000}s - the IndexedDB read has not settled`,
            ),
          STALLED_LOAD_MS,
        );

        const port = reconcilePort(stateRef, filesRef, lifecycleManager);
        const decision = await reconcileBeforeOpen(stub, port);
        if (decision.drop) {
          lifecycleManager.removeFiles([fileId], stateRef);
          clearTimeout(stall);
          return;
        }
        
        const hvhFile = await (
          decision.file
            ? Promise.resolve(createHVHFile(decision.file, fileId))
            : fileStorage.getHVHFile(fileId)
        ).finally(() => clearTimeout(stall));
        if (!hvhFile) {

          console.error(
            `[Hydration] No readable data for ${stub.name} (${fileId}); removing it from the workbench`,
          );
          lifecycleManager.removeFiles([fileId], stateRef);
          return;
        }

        filesRef.current.set(fileId, hvhFile);
        bindPdfAccess(hvhFile, fileId);
        Object.assign(record, decision.updates);
        if (
          (hvhFile.type === "application/pdf" ||
            /\.pdf$/i.test(hvhFile.name)) &&
          (decision.contentReplaced ||
            record.processedFile?.isEncrypted === undefined)
        ) {
          record.processedFile = {
            pages: [],
            isEncrypted: await FileAnalyzer.isPDFEncrypted(hvhFile),
          };
        }
        if (filesRef.current.get(fileId) !== hvhFile) return;
        bindPdfAccess(hvhFile, fileId);
        dispatch({
          type: "ADD_FILES",
          payload: { hvhFileStubs: [record] },
        });

        if (decision.updates && Object.keys(decision.updates).length > 0)
          lifecycleManager.updateHVHFileStub(fileId, decision.updates);

        decision.afterPublish?.();

        const needsProcessing =
          
          decision.contentReplaced === true ||
          !stub.processedFile ||
          !stub.processedFile.pages ||
          stub.processedFile.pages.length === 0 ||
          stub.processedFile.totalPages !== stub.processedFile.pages.length;
        if (
          needsProcessing &&
          (!record.processedFile?.isEncrypted || getPdfAccess(hvhFile))
        ) {
          scheduleMetadataFor(hvhFile);
        }
        return hvhFile;
      })()
        .catch((error) => {
          console.error(`[Hydration] Failed to load ${fileId}:`, error);
          return undefined;
        })
        .finally(() => {
          if (libraryLoads.get(fileId)?.promise === load)
            libraryLoads.delete(fileId);
        });
      libraryLoads.set(fileId, { promise: load, quickKey: stub.quickKey });
      loads.push(load);
    }

    addFilesMutex.unlock();
    ownsImportLock = false;
    const loadedFiles = await Promise.all(loads);
    return loadedFiles.filter(
      (file): file is HVHFile => file !== undefined,
    );
  } finally {
    if (ownsImportLock) addFilesMutex.unlock();
  }
}

export const createFileActions = (
  dispatch: React.Dispatch<FileContextAction>,
) => ({
  setSelectedFiles: (fileIds: FileId[]) =>
    dispatch({ type: "SET_SELECTED_FILES", payload: { fileIds } }),
  setSelectedPages: (pageNumbers: number[]) =>
    dispatch({ type: "SET_SELECTED_PAGES", payload: { pageNumbers } }),
  clearSelections: () => dispatch({ type: "CLEAR_SELECTIONS" }),
  setProcessing: (isProcessing: boolean, progress = 0) =>
    dispatch({ type: "SET_PROCESSING", payload: { isProcessing, progress } }),
  setHasUnsavedChanges: (hasChanges: boolean) =>
    dispatch({ type: "SET_UNSAVED_CHANGES", payload: { hasChanges } }),
  pinFile: (fileId: FileId) =>
    dispatch({ type: "PIN_FILE", payload: { fileId } }),
  unpinFile: (fileId: FileId) =>
    dispatch({ type: "UNPIN_FILE", payload: { fileId } }),
  resetContext: () => dispatch({ type: "RESET_CONTEXT" }),
  markFileError: (fileId: FileId) =>
    dispatch({ type: "MARK_FILE_ERROR", payload: { fileId } }),
  clearFileError: (fileId: FileId) =>
    dispatch({ type: "CLEAR_FILE_ERROR", payload: { fileId } }),
  clearAllFileErrors: () => dispatch({ type: "CLEAR_ALL_FILE_ERRORS" }),
  updateHVHFileStub: (
    fileId: FileId,
    updates: Partial<HVHFileStub>,
  ) =>
    dispatch({ type: "UPDATE_FILE_RECORD", payload: { id: fileId, updates } }),
});
