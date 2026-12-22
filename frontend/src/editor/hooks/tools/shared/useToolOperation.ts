import { useCallback, useRef, useEffect, useContext } from "react";
import apiClient from "@editor/services/apiClient";
import {
  assertFilesNotBlocked,
  policySourceIds,
} from "@editor/services/policyFileGuard";
import { useTranslation } from "react-i18next";
import { useFileContext } from "@editor/contexts/FileContext";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import { ViewerContext } from "@editor/contexts/ViewerContext";
import { toolAcceptsFile } from "@editor/utils/toolIOCompat";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import {
  prepareUnlockedFile,
  protectUnlockedResults,
  preflightPdfOperation,
  signedPdfEditRefused,
} from "@editor/services/pdfSessionUnlock";
import { useToolState } from "@editor/hooks/tools/shared/useToolState";
import {
  useToolApiCalls,
  type ApiCallsConfig,
} from "@editor/hooks/tools/shared/useToolApiCalls";
import { useToolResources } from "@editor/hooks/tools/shared/useToolResources";
import {
  extractErrorMessage,
  handle422Error,
  isSignupRequiredError,
  isUnauthorizedError,
} from "@editor/utils/toolErrorHandler";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import {
  HVHFile,
  extractFiles,
  FileId,
  HVHFileStub,
} from "@editor/types/fileContext";
import { FILE_EVENTS } from "@editor/services/errorUtils";
import {
  errorCodeOf,
  reportToolFailure,
  wasCancelled,
} from "@editor/services/failureReporting";
import { stashRetryPayload } from "@editor/services/notificationRetry";
import { refreshNotificationsNow } from "@editor/hooks/useNotifications";
import { useResolutionContinuation } from "@editor/hooks/tools/shared/useResolutionContinuation";
import { useNotificationsAvailable } from "@editor/components/notifications/useNotificationsAvailable";
import { zipFileService } from "@editor/services/zipFileService";
import { getFilenameWithoutExtension } from "@editor/utils/fileUtils";
import {
  createChildStub,
  generateProcessedFileMetadata,
} from "@editor/contexts/file/fileActions";
import { createNewHVHFileStub } from "@editor/types/fileContext";
import { ToolOperation } from "@editor/types/file";
import { ensureBackendReady } from "@editor/services/backendReadinessGuard";
import { notifyToolCompleted } from "@editor/services/toolUsageTracker";
import { useCreditCheck } from "@editor/hooks/useCreditCheck";
import { useToolRunComplete } from "@editor/hooks/useToolRunComplete";
import { notifyPdfProcessingComplete } from "@editor/services/desktopNotificationService";
import {
  buildInputTracking,
  buildOutputPairs,
} from "@editor/hooks/tools/shared/toolOperationHelpers";
import {
  ToolType,
  defineSingleFileTool,
  defineMultiFileTool,
  defineCustomTool,
  ToolOperationConfig,
  ToolOperationHook,
  CustomProcessorResult,
  SingleFileToolOperationConfig,
  MultiFileToolOperationConfig,
  CustomToolOperationConfig,
  ProcessingProgress,
  ResponseHandler,
} from "@editor/hooks/tools/shared/toolOperationTypes";

export {
  ToolType,
  defineSingleFileTool,
  defineMultiFileTool,
  defineCustomTool,
};
export type {
  ToolOperationConfig,
  ToolOperationHook,
  CustomProcessorResult,
  SingleFileToolOperationConfig,
  MultiFileToolOperationConfig,
  CustomToolOperationConfig,
  ProcessingProgress,
  ResponseHandler,
};

export { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";

export const useToolOperation = <TParams>(
  config: ToolOperationConfig<TParams>,
): ToolOperationHook<TParams> => {
  const { t } = useTranslation();
  const isAnonymous = false;
  const { config: appConfig } = useAppConfig();
  const { addFiles, consumeFiles, undoConsumeFiles, selectors } =
    useFileContext();
  const { actions: navActions } = useNavigationActions();
  const viewerContext = useContext(ViewerContext);
  const setActiveFileId = viewerContext?.setActiveFileId ?? (() => {});

  const { state, actions } = useToolState();
  const { actions: fileActions } = useFileContext();
  const { processFiles, cancelOperation: cancelApiCalls } =
    useToolApiCalls<TParams>();
  const inspectionCancellation = useRef<AbortController | null>(null);
  const {
    generateThumbnails,
    createDownloadInfo,
    cleanupBlobUrls,
    extractZipFiles,
  } = useToolResources();

  const endpointString = config.endpoint
    ? typeof config.endpoint === "function"
      ? config.defaultParameters
        ? (config.endpoint(config.defaultParameters) ?? undefined)
        : undefined
      : config.endpoint
    : undefined;

  const { checkCredits } = useCreditCheck(config.operationType, endpointString);
  const willUseCloud = false;
  const continueResolutions = useResolutionContinuation();
  const notificationsAvailable = useNotificationsAvailable();
  const onToolRunComplete = useToolRunComplete();

  const lastOperationRef = useRef<{
    inputFiles: File[];
    inputHVHFileStubs: HVHFileStub[];
    outputFileIds: FileId[];
  } | null>(null);

  const reportFailure = useCallback(
    (
      error: unknown,
      fileIds: FileId[],
      runtimeEndpoint: string | undefined,
      params: TParams,
    ) => {
      if (fileIds.length === 0 || wasCancelled(error)) return;

      void reportToolFailure({
        operation: config.operationType,
        error,
        fileIds,
      }).then(refreshNotificationsNow);

      if (
        !runtimeEndpoint ||
        config.toolType === ToolType.custom ||
        !notificationsAvailable
      ) {
        return;
      }

      const apiParams = config.toApiParams?.(params);
      void errorCodeOf(error).then((errorCode) =>
        stashRetryPayload({
          operation: config.operationType,
          endpoint: runtimeEndpoint,
          params: (apiParams ?? params) as Record<string, unknown>,
          paramsMapped: apiParams !== undefined,
          fileIds,
          multiFile: config.toolType === ToolType.multiFile,
          errorCode,
          recordedAt: Date.now(),
        }),
      );
    },
    [config, notificationsAvailable],
  );

  const editsInBrowser = useCallback(
    (endpoint: string | undefined) =>
      !endpoint && config.endpoint === undefined && !!config.customProcessor,
    [config.customProcessor, config.endpoint],
  );

  const getCompatibleFiles = useCallback(
    (params: TParams, selectedFiles: HVHFile[]) => {
      const endpoint =
        typeof config.endpoint === "function"
          ? config.endpoint(params)
          : config.endpoint;
      return selectedFiles.filter(
        (file) =>
          toolAcceptsFile(
            endpoint ?? undefined,
            selectors.getHVHFileStub(file.fileId) ?? file,
          ) &&
          !signedPdfEditRefused(
            getPdfAccess(file),
            endpoint ?? undefined,
            editsInBrowser(endpoint ?? undefined),
          ),
      );
    },
    [config.endpoint, editsInBrowser, selectors],
  );

  const eligibleFilesRef = useRef<HVHFile[]>([]);
  const getEligibleFiles = useCallback(
    (params: TParams, selectedFiles: HVHFile[]) => {
      const eligibleFiles = getCompatibleFiles(params, selectedFiles).filter(
        (file) => file.size > 0,
      );
      const previous = eligibleFilesRef.current;
      if (
        eligibleFiles.length === previous.length &&
        eligibleFiles.every((file, index) => file === previous[index])
      ) {
        return previous;
      }
      eligibleFilesRef.current = eligibleFiles;
      return eligibleFiles;
    },
    [getCompatibleFiles],
  );

  const executeOperation = useCallback(
    async (params: TParams, selectedFiles: HVHFile[]): Promise<void> => {
      const policyIds = selectedFiles.flatMap((file) => {
        const stub = selectors.getHVHFileStub(file.fileId);
        return stub ? policySourceIds(stub) : [file.fileId];
      });
      const cancellation = new AbortController();
      inspectionCancellation.current?.abort();
      inspectionCancellation.current = cancellation;
      try {
        assertFilesNotBlocked(policyIds);
      } catch (error) {
        actions.setError(extractErrorMessage(error));
        return;
      }
      
      if (selectedFiles.length === 0) {
        actions.setError(t("noFileSelected", "No file loaded"));
        return;
      }

      const runtimeEndpoint: string | undefined = config.endpoint
        ? typeof config.endpoint === "function"
          ? (config.endpoint(params) ?? undefined)
          : config.endpoint
        : undefined;

      const compatibleFiles = getCompatibleFiles(params, selectedFiles);

      const zeroByteFiles = compatibleFiles.filter((file) => file.size === 0);
      if (zeroByteFiles.length > 0) {
        try {
          for (const f of zeroByteFiles) {
            fileActions.markFileError(f.fileId);
          }
        } catch (e) {
          console.log("markFileError", e);
        }
      }
      const validFiles: HVHFile[] = compatibleFiles.filter(
        (file) => file.size > 0,
      );
      if (validFiles.length === 0) {
        actions.setError(t("noValidFiles", "No valid files to process"));
        return;
      }

      const creditError = await checkCredits(runtimeEndpoint);
      if (creditError !== null) {
        actions.setError(creditError);
        return;
      }

      const endpointForReadyCheck =
        config.toolType !== ToolType.custom ? runtimeEndpoint : undefined;
      const backendReady = await ensureBackendReady(endpointForReadyCheck);
      if (!backendReady) {
        actions.setError(
          t(
            "backendHealth.offline",
            "Embedded backend is offline. Please try again shortly.",
          ),
        );
        return;
      }

      actions.setLoading(true);
      actions.setError(null);
      actions.resetResults();
      cleanupBlobUrls();

      actions.setStatus("Processing files...");

      let externalErrorFileIds: string[] = [];
      const errorListener = (e: Event) => {
        const detail = (e as CustomEvent<{ fileIds?: unknown }>)?.detail;
        if (detail?.fileIds) {
          externalErrorFileIds = Array.isArray(detail.fileIds)
            ? detail.fileIds
            : [];
        }
      };
      window.addEventListener(FILE_EVENTS.markError, errorListener);

      try {
        assertFilesNotBlocked(policyIds);
        const permitted = await preflightPdfOperation(
          validFiles,
          runtimeEndpoint,
          config.toolType !== ToolType.singleFile &&
            config.operationType !== "extractPages",
          (file) =>
            fileActions.requestPdfOwnerAccess(
              file.fileId,
              t(`${config.operationType}.title`, config.operationType),
            ),
          cancellation.signal,
          (file) =>
            selectors.getHVHFileStub(file.fileId)?.processedFile
              ?.isEncrypted === true,
          editsInBrowser(runtimeEndpoint),
        );
        if (!permitted) return;
        let processedFiles: File[];
        let successSourceIds: FileId[] = [];
        let unprocessedSourceIds: FileId[] = [];

        const filesForAPI: File[] = [];
        for (const file of validFiles) {
          filesForAPI.push(
            config.toolType === ToolType.singleFile
              ? file
              : await prepareUnlockedFile(
                  file,
                  runtimeEndpoint,
                  cancellation.signal,
                ),
          );
        }

        switch (config.toolType) {
          case ToolType.singleFile: {
            
            const apiCallsConfig: ApiCallsConfig<TParams> = {
              endpoint: config.endpoint,
              buildFormData: config.buildFormData,
              filePrefix: config.filePrefix,
              responseHandler: config.responseHandler,
              preserveBackendFilename: config.preserveBackendFilename,
            };
            console.debug("[useToolOperation] Multi-file start", {
              count: filesForAPI.length,
            });
            const result = await processFiles(
              params,
              validFiles,
              apiCallsConfig,
              actions.setProgress,
              actions.setStatus,
              fileActions.markFileError,
            );
            processedFiles = result.outputFiles;
            successSourceIds = result.successSourceIds;
            unprocessedSourceIds = result.unprocessedSourceIds;

            for (const failed of result.failedInputs) {
              reportFailure(
                failed.error,
                [failed.fileId],
                runtimeEndpoint,
                params,
              );
            }
            console.debug("[useToolOperation] Multi-file results", {
              outputFiles: processedFiles.length,
              successSources: result.successSourceIds.length,
              failedInputs: result.failedInputs.length,
            });
            break;
          }
          case ToolType.multiFile: {
            
            actions.setStatus("Processing files...");
            const formData = config.buildFormData(params, filesForAPI);
            const endpoint =
              typeof config.endpoint === "function"
                ? config.endpoint(params)
                : config.endpoint;
            if (!endpoint) {
              throw new Error(
                "This operation has no backend endpoint and cannot be executed directly.",
              );
            }

            const response = await apiClient.post(endpoint, formData, {
              responseType: "blob",
            });

            const responseBlob: Blob = response.data;
            const contentTypeHeader = response.headers?.["content-type"];

            if (config.responseHandler) {
              processedFiles = await config.responseHandler(
                responseBlob,
                filesForAPI,
              );
            } else if (
              await zipFileService.isZipResponse(
                responseBlob,
                typeof contentTypeHeader === "string"
                  ? contentTypeHeader
                  : undefined,
              )
            ) {
              processedFiles = await extractZipFiles(responseBlob);
            } else {
              const filename = `${config.filePrefix}${filesForAPI[0]?.name || "document.pdf"}`;
              processedFiles = [
                new File([responseBlob], filename, { type: "application/pdf" }),
              ];
            }

            if (processedFiles.length === 0) {
              throw new Error(
                "The server processed the request but returned no files.",
              );
            }

            successSourceIds = validFiles.map((f) => f.fileId);
            break;
          }

          case ToolType.custom: {
            actions.setStatus("Processing files...");
            const result = await config.customProcessor(params, filesForAPI);

            processedFiles = result.files;
            const consumedAllInputs = result.consumedAllInputs || false;

            if (consumedAllInputs) {
              successSourceIds = validFiles.map((f) => f.fileId);
            } else {
              
              const inputBaseNames = new Map<string, FileId>();
              for (const f of validFiles) {
                const base = getFilenameWithoutExtension(f.name || "");
                inputBaseNames.set(base, f.fileId);
              }
              const mappedSuccess: FileId[] = [];
              for (const out of processedFiles) {
                const base = getFilenameWithoutExtension(out.name || "");
                const id = inputBaseNames.get(base);
                if (id) mappedSuccess.push(id);
              }
              
              if (mappedSuccess.length === 0) {
                successSourceIds = validFiles
                  .slice(0, processedFiles.length)
                  .map((f) => f.fileId);
              } else {
                successSourceIds = mappedSuccess;
              }
            }
            break;
          }
        }

        if (config.toolType !== ToolType.singleFile) {
          if (config.operationType === "extractPages") {
            if (processedFiles.length !== validFiles.length)
              throw new Error(
                "Unable to match extracted pages to their protection source.",
              );
            const protectedFiles: File[] = [];
            for (const [index, file] of processedFiles.entries()) {
              protectedFiles.push(
                ...(await protectUnlockedResults(
                  [file],
                  [validFiles[index]],
                  runtimeEndpoint,
                )),
              );
            }
            processedFiles = protectedFiles;
          } else {
            processedFiles = await protectUnlockedResults(
              processedFiles,
              validFiles,
              runtimeEndpoint,
            );
          }
        }

        try {
          const allInputIds = validFiles.map((f) => f.fileId);
          const okSet = new Set(successSourceIds);
          
          for (const okId of okSet) {
            try {
              fileActions.clearFileError(okId);
            } catch (_e) {
              void _e;
            }
          }
          
          for (const id of allInputIds) {
            if (!okSet.has(id) && !unprocessedSourceIds.includes(id)) {
              try {
                fileActions.markFileError(id);
              } catch (_e) {
                void _e;
              }
            }
          }
        } catch (_e) {
          void _e;
        }

        if (externalErrorFileIds.length > 0) {
          
          successSourceIds = validFiles
            .map((f) => f.fileId)
            .filter(
              (id) =>
                !externalErrorFileIds.includes(id) &&
                !unprocessedSourceIds.includes(id),
            );
          
          try {
            for (const badId of externalErrorFileIds) {
              fileActions.markFileError(badId as FileId);
            }
          } catch (_e) {
            void _e;
          }
        }

        if (processedFiles.length > 0) {
          assertFilesNotBlocked(policyIds);
          actions.setFiles(processedFiles);

          actions.setGeneratingThumbnails(true);
          const [thumbnails, downloadInfo] = await Promise.all([
            generateThumbnails(processedFiles),
            createDownloadInfo(processedFiles, config.operationType),
          ]);
          actions.setGeneratingThumbnails(false);

          actions.setThumbnails(thumbnails);
          assertFilesNotBlocked(policyIds);

          const isVersionOp =
            processedFiles.length > 0 &&
            successSourceIds.length === processedFiles.length &&
            successSourceIds.every((id, i) => {
              const inputFile = validFiles.find((f) => f.fileId === id);
              const inExt = inputFile?.name.split(".").pop()?.toLowerCase();
              const outExt = processedFiles[i].name
                .split(".")
                .pop()
                ?.toLowerCase();
              return inExt != null && inExt === outExt;
            });

          actions.setStatus("Generating metadata for processed files...");
          const processedFileMetadataArray = await Promise.all(
            processedFiles.map((file) => generateProcessedFileMetadata(file)),
          );

          const { inputFileIds, inputHVHFileStubs } = buildInputTracking(
            validFiles,
            selectors,
          );

          let producedFileIds: FileId[] = [];
          
          let consumedInputIds: FileId[] = [];

          if (isVersionOp) {

            const downloadLocalPath =
              selectors.getHVHFileStub(validFiles[0].fileId)?.localFilePath ??
              null;

            const newToolOperation: ToolOperation = {
              toolId: config.operationType,
              timestamp: Date.now(),
            };

            const successInputStubs = successSourceIds
              .map((id) => selectors.getHVHFileStub(id))
              .filter(Boolean) as HVHFileStub[];

            if (successInputStubs.length !== processedFiles.length) {
              console.warn(
                "[useToolOperation] Mismatch successInputStubs vs outputs",
                {
                  successInputStubs: successInputStubs.length,
                  outputs: processedFiles.length,
                },
              );
            }

            const { outputHVHFileStubs, outputHVHFiles } = buildOutputPairs(
              processedFiles,
              thumbnails,
              processedFileMetadataArray,
              (file, thumbnail, metadata, index) =>
                createChildStub(
                  successInputStubs[index] ||
                    inputHVHFileStubs[index] ||
                    inputHVHFileStubs[0],
                  newToolOperation,
                  file,
                  metadata?.thumbnailUrl || thumbnail,
                  metadata,
                ),
            );

            const toConsumeInputIds = successSourceIds.filter((id) =>
              inputFileIds.includes(id),
            );
            consumedInputIds = toConsumeInputIds;
            console.debug("[useToolOperation] Consuming files (version)", {
              inputCount: inputFileIds.length,
              toConsume: toConsumeInputIds.length,
            });
            assertFilesNotBlocked(policyIds);
            const outputFileIds = await consumeFiles(
              toConsumeInputIds,
              outputHVHFiles,
              outputHVHFileStubs,
            );

            if (outputFileIds.length === 1) setActiveFileId(outputFileIds[0]);
            producedFileIds = outputFileIds;

            await notifyPdfProcessingComplete(outputFileIds.length);

            if (toConsumeInputIds.length === 1 && outputFileIds.length === 1) {
              const inputStub = selectors.getHVHFileStub(toConsumeInputIds[0]);
              if (inputStub?.localFilePath) {
                fileActions.updateHVHFileStub(outputFileIds[0], {
                  localFilePath: inputStub.localFilePath,
                });
              }
            }

            actions.setDownloadInfo(
              downloadInfo.url,
              downloadInfo.filename,
              downloadLocalPath,
              outputFileIds,
            );

            lastOperationRef.current = {
              inputFiles: extractFiles(validFiles),
              inputHVHFileStubs: inputHVHFileStubs.map((record) => ({
                ...record,
              })),
              outputFileIds,
            };

            continueResolutions({
              operation: config.operationType,
              inputFileIds: validFiles.map((file) => file.fileId),
              outputs: processedFiles.map((file, index) => ({
                file,
                fileId: outputFileIds[index] ?? null,
                sourceFileId: successSourceIds[index] ?? null,
              })),
            });
          } else {

            const { outputHVHFileStubs, outputHVHFiles } = buildOutputPairs(
              processedFiles,
              thumbnails,
              processedFileMetadataArray,
              (file, thumbnail, metadata) =>
                createNewHVHFileStub(
                  file,
                  undefined,
                  metadata?.thumbnailUrl || thumbnail,
                  metadata,
                ),
            );

            const toConsumeInputIds = successSourceIds.filter((id) =>
              inputFileIds.includes(id),
            );
            consumedInputIds = toConsumeInputIds;
            console.debug("[useToolOperation] Consuming files (independent)", {
              inputCount: inputFileIds.length,
              toConsume: toConsumeInputIds.length,
            });
            assertFilesNotBlocked(policyIds);
            const outputFileIds = await consumeFiles(
              toConsumeInputIds,
              outputHVHFiles,
              outputHVHFileStubs,
            );
            producedFileIds = outputFileIds;

            await notifyPdfProcessingComplete(outputFileIds.length);

            actions.setDownloadInfo(
              downloadInfo.url,
              downloadInfo.filename,
              null,
              outputFileIds,
            );

            const isSinglePdf =
              processedFiles.length === 1 &&
              processedFiles[0].type === "application/pdf";
            navActions.setWorkbench(isSinglePdf ? "viewer" : "fileEditor");

            lastOperationRef.current = {
              inputFiles: extractFiles(validFiles),
              inputHVHFileStubs: inputHVHFileStubs.map((record) => ({
                ...record,
              })),
              outputFileIds,
            };

            continueResolutions({
              operation: config.operationType,
              inputFileIds: validFiles.map((file) => file.fileId),
              outputs: processedFiles.map((file, index) => ({
                file,
                fileId: outputFileIds[index] ?? null,
                sourceFileId: null,
              })),
            });
          }

          notifyToolCompleted({
            toolId: config.operationType,
            inputs: inputHVHFileStubs.filter((stub) =>
              consumedInputIds.includes(stub.id),
            ),
            outputFileIds: producedFileIds,
          });
          onToolRunComplete();
        }
      } catch (error) {
        if (cancellation.signal.aborted) return;
        if (isSignupRequiredError(error)) {
          actions.setStatus("");
          return;
        }
        if (isUnauthorizedError(error)) {
          actions.setError(
            t("auth.signInToUseTool", "Please sign in to use this tool."),
          );
          actions.setStatus("");
          return;
        }
        try {
          const handled = await handle422Error(error, (id) =>
            fileActions.markFileError(id as FileId),
          );
          if (handled) {
            actions.setStatus(
              "Process failed due to invalid/corrupted file(s)",
            );
            return;
          }
        } catch (_e) {
          void _e;
        }

        reportFailure(
          error,
          validFiles.map((file) => file.fileId),
          runtimeEndpoint,
          params,
        );

        const customErrorMessage = config.getErrorMessage
          ? await config.getErrorMessage(error)
          : undefined;
        if (customErrorMessage === null) {
          actions.setError(null);
        } else {
          actions.setError(customErrorMessage || extractErrorMessage(error));
        }
        actions.setStatus("");
      } finally {
        if (inspectionCancellation.current === cancellation)
          inspectionCancellation.current = null;
        window.removeEventListener(FILE_EVENTS.markError, errorListener);
        actions.setLoading(false);
        actions.setProgress(null);
      }
    },
    [
      t,
      isAnonymous,
      appConfig?.enableLogin,
      config,
      actions,
      selectors,
      fileActions,
      addFiles,
      consumeFiles,
      navActions,
      processFiles,
      generateThumbnails,
      createDownloadInfo,
      cleanupBlobUrls,
      extractZipFiles,
      willUseCloud,
      checkCredits,
      continueResolutions,
      notificationsAvailable,
      onToolRunComplete,
      reportFailure,
      getCompatibleFiles,
    ],
  );

  const cancelOperation = useCallback(() => {
    inspectionCancellation.current?.abort();
    cancelApiCalls();
    actions.setLoading(false);
    actions.setProgress(null);
    actions.setStatus("Operation cancelled");
  }, [cancelApiCalls, actions]);

  const resetResults = useCallback(() => {
    cleanupBlobUrls();
    actions.resetResults();
    
    lastOperationRef.current = null;
  }, [cleanupBlobUrls, actions]);

  useEffect(() => {
    return () => {
      inspectionCancellation.current?.abort();
      lastOperationRef.current = null;
    };
  }, []);

  const undoOperation = useCallback(async () => {
    if (!lastOperationRef.current) {
      actions.setError(t("noOperationToUndo", "No operation to undo"));
      return;
    }

    const { inputFiles, inputHVHFileStubs, outputFileIds } =
      lastOperationRef.current;

    if (inputFiles.length === 0 || inputHVHFileStubs.length === 0) {
      actions.setError(
        t("invalidUndoData", "Cannot undo: invalid operation data"),
      );
      return;
    }

    if (outputFileIds.length === 0) {
      actions.setError(
        t(
          "noFilesToUndo",
          "Cannot undo: no files were processed in the last operation",
        ),
      );
      return;
    }

    try {
      
      await undoConsumeFiles(inputFiles, inputHVHFileStubs, outputFileIds);

      resetResults();
      lastOperationRef.current = null;

      actions.setStatus(t("undoSuccess", "Operation undone successfully"));
    } catch (error) {
      let errorMessage = extractErrorMessage(error);

      const err = error as { message?: string; name?: string };
      if (err.message?.includes("Mismatch between input files")) {
        errorMessage = t(
          "undoDataMismatch",
          "Cannot undo: operation data is corrupted",
        );
      } else if (err.message?.includes("IndexedDB")) {
        errorMessage = t(
          "undoStorageError",
          "Undo completed but some files could not be saved to storage",
        );
      } else if (err.name === "QuotaExceededError") {
        errorMessage = t(
          "undoQuotaError",
          "Cannot undo: insufficient storage space",
        );
      }

      actions.setError(
        `${t("undoFailed", "Failed to undo operation")}: ${errorMessage}`,
      );

      // Don't clear the operation data if undo failed - user might want to try again
    }
  }, [undoConsumeFiles, resetResults, actions, t]);

  return {
    
    files: state.files,
    thumbnails: state.thumbnails,
    isGeneratingThumbnails: state.isGeneratingThumbnails,
    downloadUrl: state.downloadUrl,
    downloadFilename: state.downloadFilename,
    downloadLocalPath: state.downloadLocalPath,
    outputFileIds: state.outputFileIds,
    isLoading: state.isLoading,
    status: state.status,
    errorMessage: state.errorMessage,
    progress: state.progress,
    willUseCloud,

    getEligibleFiles,
    executeOperation,
    resetResults,
    clearError: actions.clearError,
    cancelOperation,
    undoOperation,
  };
};
