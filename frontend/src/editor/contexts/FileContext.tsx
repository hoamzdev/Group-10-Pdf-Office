

import {
  useReducer,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  FileContextProviderProps,
  FileContextSelectors,
  FileContextActionsValue,
  FileContextActions,
  FileContextAction,
  FileId,
  HVHFileStub,
  HVHFile,
  createHVHFile,
} from "@editor/types/fileContext";

import {
  fileContextReducer,
  initialFileContextState,
  withReducerIdentityGuard,
} from "@editor/contexts/file/FileReducer";
import { createFileSelectors } from "@editor/contexts/file/fileSelectors";
import {
  addFiles,
  addHVHFileStubs,
  reconcileOpenFilesAt,
  consumeFiles,
  undoConsumeFiles,
  createFileActions,
  createChildStub,
  createProcessedFile,
  generateProcessedFileMetadata,
  hydrateMetadataFor,
} from "@editor/contexts/file/fileActions";
import { FileLifecycleManager } from "@editor/contexts/file/lifecycle";
import {
  FileStoreContext,
  FileActionsContext,
  type FileStateStore,
} from "@editor/contexts/file/contexts";
import {
  IndexedDBProvider,
  useIndexedDB,
} from "@editor/contexts/IndexedDBContext";
import { fileStorage, onRecordUnreadable } from "@editor/services/fileStorage";
import { useZipConfirmation } from "@editor/hooks/useZipConfirmation";
import ZipWarningModal from "@editor/components/shared/ZipWarningModal";
import EncryptedPdfUnlockModal from "@editor/components/shared/EncryptedPdfUnlockModal";
import { useTranslation } from "react-i18next";
import {
  inspectLocalPdfAccess,
  ensureLocalPdfAccess,
  bindPdfAccess,
  clearPdfAccess,
  forgetPdfAccess,
  forgetPreviewPdfAccess,
  getPdfAccess,
  pdfAccessLifetime,
  rememberPdfAccess,
  signedPdfEditPolicyOn,
  signedPdfEditsBlocked,
  subscribePdfAccess,
  type PdfAccess,
} from "@editor/services/pdfAccessService";
import { alert } from "@editor/components/toast";
import { hasPdfPermissionOverride } from "@editor/services/pdfPermissions";

import { reportFilesRemoved } from "@editor/services/failureReporting";
import {
  addPendingUnlocks,
  setPendingUnlocks,
} from "@editor/services/pendingUnlocks";
import { handlePasswordError } from "@editor/utils/toolErrorHandler";
import { SignedPdfEditsBlockedError } from "@editor/services/pdfSessionUnlock";
import apiClient from "@editor/services/apiClient";
import { buildRemovePasswordFormData } from "@editor/hooks/tools/removePassword/buildRemovePasswordFormData";
import { combineAbortSignals } from "@editor/utils/combineAbortSignals";

function FileContextInner({
  children,
  enablePersistence = true,
}: FileContextProviderProps) {

  const guardedReducer = useMemo(
    () => withReducerIdentityGuard(fileContextReducer),
    [],
  );
  const [state, dispatch] = useReducer(guardedReducer, initialFileContextState);

  const indexedDBValue = useIndexedDB();
  const indexedDB = enablePersistence ? indexedDBValue : null;

  const filesRef = useRef<Map<FileId, File>>(new Map());

  const stateRef = useRef(state);
  stateRef.current = state;

  const {
    confirmationState,
    requestConfirmation,
    handleConfirm,
    handleCancel,
  } = useZipConfirmation();

  const lifecycleManagerRef = useRef<FileLifecycleManager | null>(null);
  if (!lifecycleManagerRef.current) {
    lifecycleManagerRef.current = new FileLifecycleManager(filesRef, dispatch);
  }
  const lifecycleManager = lifecycleManagerRef.current;
  const { t } = useTranslation();

  const [encryptedQueue, setEncryptedQueue] = useState<FileId[]>([]);
  const [activeEncryptedFileId, setActiveEncryptedFileId] =
    useState<FileId | null>(null);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [openingInspection, setOpeningInspection] = useState<{
    fileId: FileId;
    error?: string;
  } | null>(null);
  const [inspectionAttempt, setInspectionAttempt] = useState(0);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [openingPasswordToRemove, setOpeningPasswordToRemove] = useState<
    string | null
  >(null);
  const ownerRequests = useRef(
    new Map<
      FileId,
      {
        action: string;
        preservationReason?: string;
        promise: Promise<boolean>;
        resolve: (allowed: boolean) => void;
      }
    >(),
  );
  const observedFileIdsRef = useRef<Set<FileId>>(new Set());
  const admissionResults = useRef(
    new Map<FileId, Promise<boolean | HVHFile>>(),
  );
  const pendingAdmissions = useRef(
    new Map<
      FileId,
      {
        stub: HVHFileStub;
        publishOnUnlock: boolean;
        admitted: Promise<boolean | HVHFile>;
        resolve: (admitted: boolean | HVHFile) => void;
      }
    >(),
  );

  const dispatchWithUnlock = useCallback((action: FileContextAction) => {
    if (
      action.type !== "ADD_FILES" &&
      action.type !== "CONSUME_FILES" &&
      action.type !== "UNDO_CONSUME_FILES"
    ) {
      dispatch(action);
      return;
    }
    const ready: HVHFileStub[] = [];
    const locked: FileId[] = [];
    const stubs =
      action.type === "ADD_FILES"
        ? action.payload.hvhFileStubs
        : action.type === "CONSUME_FILES"
          ? action.payload.outputHVHFileStubs
          : action.payload.inputHVHFileStubs;
    for (const stub of stubs) {
      if (!stub.processedFile?.isEncrypted || getPdfAccess(stub.id)) {
        ready.push(stub);
        continue;
      }
      if (pendingAdmissions.current.has(stub.id)) continue;
      let resolve!: (admitted: boolean | HVHFile) => void;
      const admitted = new Promise<boolean | HVHFile>((settle) => {
        resolve = settle;
      });
      pendingAdmissions.current.set(stub.id, {
        stub,
        publishOnUnlock: action.type !== "CONSUME_FILES",
        admitted,
        resolve,
      });
      admissionResults.current.set(stub.id, admitted);
      locked.push(stub.id);
    }
    if (locked.length) {
      addPendingUnlocks(locked);
      setEncryptedQueue((queue) => [...queue, ...locked]);
    }
    if (
      action.type === "CONSUME_FILES" &&
      stubs.some((stub) => pendingAdmissions.current.has(stub.id))
    ) {
      const sourceFileIds = Array.from(
        new Set(
          action.payload.inputFileIds.flatMap((id) => [
            id,
            ...(stateRef.current.files.byId[id]?.sourceFileIds ?? []),
          ]),
        ),
      );
      
      void Promise.all(
        stubs.map(async (stub) => {
          const pending = pendingAdmissions.current.get(stub.id);
          const result = pending ? await pending.admitted : true;
          const admittedStub = pending?.stub ?? stub;
          return result !== false && filesRef.current.has(admittedStub.id)
            ? admittedStub
            : null;
        }),
      ).then((results) => {
        const admitted = results.filter(
          (stub): stub is HVHFileStub =>
            stub !== null && filesRef.current.has(stub.id),
        );
        if (admitted.length === results.length) {
          dispatch({
            ...action,
            payload: { ...action.payload, outputHVHFileStubs: admitted },
          });
        } else if (admitted.length) {
          dispatch({
            type: "ADD_FILES",
            payload: {
              hvhFileStubs: admitted.map((stub) => ({
                ...stub,
                derivedFromTool: true,
                sourceFileIds,
              })),
            },
          });
        }
      });
      return;
    }
    if (action.type === "UNDO_CONSUME_FILES") {
      dispatch({
        ...action,
        payload: { ...action.payload, inputHVHFileStubs: ready },
      });
    } else if (action.type === "CONSUME_FILES") {
      dispatch({
        ...action,
        payload: { ...action.payload, outputHVHFileStubs: ready },
      });
    } else if (ready.length)
      dispatch({
        ...action,
        payload: { ...action.payload, hvhFileStubs: ready },
      });
  }, []);

  const awaitAdmissions = useCallback(async (files: HVHFile[]) => {
    const admitted = await Promise.all(
      files.map(async (file) => {
        const admitted = admissionResults.current.get(file.fileId);
        const result = admitted ? await admitted : true;
        admissionResults.current.delete(file.fileId);
        return result === true ? file : result === false ? null : result;
      }),
    );
    return admitted.filter(
      (file): file is HVHFile =>
        file !== null && filesRef.current.get(file.fileId) === file,
    );
  }, []);

  const cancelPendingAdmissions = useCallback((ids: readonly FileId[]) => {
    for (const id of ids) {
      ownerRequests.current.get(id)?.resolve(false);
      ownerRequests.current.delete(id);
      const pending = pendingAdmissions.current.get(id);
      if (!pending) continue;
      pendingAdmissions.current.delete(id);
      filesRef.current.delete(id);
      pending.resolve(false);
    }
    setEncryptedQueue((queue) => queue.filter((id) => !ids.includes(id)));
    setActiveEncryptedFileId((id) => (id && ids.includes(id) ? null : id));
  }, []);

  const enqueueEncryptedFiles = useCallback(
    (fileIds: FileId[]) => {
      if (fileIds.length === 0) return;
      setEncryptedQueue((prevQueue) => {
        const existing = new Set(prevQueue);
        const next = [...prevQueue];
        for (const id of fileIds) {
          if (id === activeEncryptedFileId) continue;
          if (existing.has(id)) continue;
          existing.add(id);
          next.push(id);
        }
        return next;
      });
    },
    [activeEncryptedFileId],
  );

  useEffect(() => {
    const previousIds = observedFileIdsRef.current;
    const nextIds = new Set<FileId>(state.files.ids);
    const newEncryptedIds: FileId[] = [];

    for (const id of state.files.ids) {
      if (!previousIds.has(id)) {
        const stub = state.files.byId[id];
        if (
          (stub?.versionNumber ?? 1) <= 1 &&
          stub?.processedFile?.isEncrypted &&
          !getPdfAccess(id)
        ) {
          newEncryptedIds.push(id);
        }
      }
    }

    if (newEncryptedIds.length > 0) {
      enqueueEncryptedFiles(newEncryptedIds);
    }

    observedFileIdsRef.current = nextIds;
  }, [state.files.ids, state.files.byId, enqueueEncryptedFiles]);

  useEffect(() => {
    if (!activeEncryptedFileId && encryptedQueue.length > 0) {
      setActiveEncryptedFileId(encryptedQueue[0]);
      setEncryptedQueue((prev) => prev.slice(1));
    }
  }, [activeEncryptedFileId, encryptedQueue]);

  useEffect(() => {
    if (
      activeEncryptedFileId &&
      !state.files.ids.includes(activeEncryptedFileId) &&
      !pendingAdmissions.current.has(activeEncryptedFileId)
    ) {
      setActiveEncryptedFileId(null);
    }
  }, [activeEncryptedFileId, state.files.ids]);

  useEffect(() => {
    setPendingUnlocks([
      ...(activeEncryptedFileId ? [activeEncryptedFileId] : []),
      ...encryptedQueue,
      ...pendingAdmissions.current.keys(),
    ]);
  }, [activeEncryptedFileId, encryptedQueue, state.files.byId]);

  useEffect(() => () => setPendingUnlocks([]), []);

  const protectionOperation = useRef<AbortController | null>(null);
  useEffect(() => {
    setUnlockPassword("");
    setUnlockError(null);
    setOpeningPasswordToRemove(null);
    const cancellation = new AbortController();
    protectionOperation.current = cancellation;
    return () => cancellation.abort();
  }, [activeEncryptedFileId]);

  useEffect(
    () =>
      onRecordUnreadable((fileId) => {
        if (!stateRef.current.files.byId[fileId]) return;
        console.error(
          `[FileContext] dropping ${fileId} from the workbench: its stored bytes are unreadable`,
        );
        lifecycleManager.removeFiles([fileId], stateRef);
      }),
    [lifecycleManager],
  );

  const handleUnlockSkip = useCallback(() => {
    protectionOperation.current?.abort();
    if (activeEncryptedFileId) {
      const ownerRequest = ownerRequests.current.get(activeEncryptedFileId);
      ownerRequest?.resolve(false);
      ownerRequests.current.delete(activeEncryptedFileId);
      if (ownerRequest || getPdfAccess(activeEncryptedFileId)) {
        setActiveEncryptedFileId(null);
        return;
      }
      const pending = pendingAdmissions.current.get(activeEncryptedFileId);
      if (pending) {
        pendingAdmissions.current.delete(activeEncryptedFileId);
        filesRef.current.delete(activeEncryptedFileId);
        forgetPdfAccess([activeEncryptedFileId]);
        pending.resolve(false);
      } else {
        lifecycleManager.removeFiles([activeEncryptedFileId], stateRef);
      }
    }
    setActiveEncryptedFileId(null);
  }, [activeEncryptedFileId, lifecycleManager]);

  const promptEncryptedUnlock = useCallback((fileId: FileId) => {
    const stub =
      pendingAdmissions.current.get(fileId)?.stub ??
      stateRef.current.files.byId[fileId];
    if (!stub) return;
    if (!stub.processedFile?.isEncrypted) {
      dispatch({
        type: "UPDATE_FILE_RECORD",
        payload: {
          id: fileId,
          updates: {
            processedFile: {
              ...stub.processedFile,
              pages: stub.processedFile?.pages ?? [],
              isEncrypted: true,
            },
          },
        },
      });
    }

    setEncryptedQueue((prevQueue) => prevQueue.filter((id) => id !== fileId));

    setActiveEncryptedFileId((currentActiveId) => {
      if (currentActiveId && currentActiveId !== fileId) {
        setEncryptedQueue((prevQueue) => {
          const withoutDuplicates = prevQueue.filter(
            (id) => id !== currentActiveId && id !== fileId,
          );
          return [currentActiveId, ...withoutDuplicates];
        });
      }
      return fileId;
    });
  }, []);

  const selectors = useMemo<FileContextSelectors>(
    () => createFileSelectors(stateRef, filesRef),
    [], // Empty deps - selectors are stable
  );

  const selectionProbes = useRef(new Map<FileId, AbortController>());
  const readSelectedFiles = useSyncExternalStore(
    subscribePdfAccess,
    signedPdfEditPolicyOn,
  );
  useEffect(() => {
    const probes = selectionProbes.current;
    const selected = new Set(readSelectedFiles ? state.ui.selectedFileIds : []);
    for (const [fileId, probe] of probes)
      if (!selected.has(fileId)) {
        probe.abort();
        probes.delete(fileId);
      }
    for (const fileId of selected) {
      const file = selectors.getFile(fileId);
      if (
        probes.has(fileId) ||
        !file ||
        getPdfAccess(file) ||
        state.files.byId[fileId]?.processedFile?.isEncrypted ||
        (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))
      )
        continue;
      const probe = new AbortController();
      probes.set(fileId, probe);
      void ensureLocalPdfAccess(file, probe.signal)
        .catch(() => {})
        .finally(() => {
          if (probes.get(fileId) === probe) probes.delete(fileId);
        });
    }
  }, [
    readSelectedFiles,
    state.ui.selectedFileIds,
    state.files.byId,
    selectors,
  ]);
  useEffect(() => {
    const probes = selectionProbes.current;
    return () => {
      for (const probe of probes.values()) probe.abort();
      probes.clear();
    };
  }, []);

  const setHasUnsavedChanges = useCallback((hasChanges: boolean) => {
    dispatch({ type: "SET_UNSAVED_CHANGES", payload: { hasChanges } });
  }, []);

  const selectFiles = (hvhFiles: HVHFile[]) => {
    dispatch({
      type: "ADD_SELECTED_FILES",
      payload: {
        fileIds: hvhFiles.map((hvhFile) => hvhFile.fileId),
      },
    });
  };

  const addRawFiles = useCallback(
    async (
      files: File[],
      options?: {
        insertAfterPageId?: string;
        selectFiles?: boolean;
        skipAutoUnzip?: boolean;
        
        skipWorkspaceDispatch?: boolean;
        skipUploadTracking?: boolean;
        derivedFromTool?: boolean;
        
        folderId?: string;
        
        presetClassification?: {
          labels: string[];
          confidence: HVHFileStub["classificationConfidence"];
        };
        
        skipMetadataHydration?: boolean;
      },
    ): Promise<HVHFile[]> => {
      const hvhFiles = await addFiles(
        {
          files,
          ...options,

          skipAutoUnzip: true,
          
          confirmLargeExtraction: requestConfirmation,
        },
        stateRef,
        filesRef,
        dispatchWithUnlock,
        lifecycleManager,
        enablePersistence,
      );

      if (hvhFiles.length > 0) {
        indexedDB?.bumpRevision?.();
      }
      const admitted = await awaitAdmissions(hvhFiles);
      if (options?.selectFiles && admitted.length > 0) selectFiles(admitted);
      return admitted;
    },
    [
      enablePersistence,
      requestConfirmation,
      indexedDB,
      dispatchWithUnlock,
      awaitAdmissions,
    ],
  );

  const addFilesWithOptions = useCallback(
    async (
      files: File[],
      options?: {
        insertAfterPageId?: string;
        selectFiles?: boolean;
        autoUnzip?: boolean;
        autoUnzipFileLimit?: number;
        skipAutoUnzip?: boolean;
        confirmLargeExtraction?: (
          fileCount: number,
          fileName: string,
        ) => Promise<boolean>;
        allowDuplicates?: boolean;
        skipUploadTracking?: boolean;
      },
    ): Promise<HVHFile[]> => {
      const hvhFiles = await addFiles(
        {
          files,
          ...options,
        },
        stateRef,
        filesRef,
        dispatchWithUnlock,
        lifecycleManager,
        enablePersistence,
      );

      if (hvhFiles.length > 0) {
        indexedDB?.bumpRevision?.();
      }
      const admitted = await awaitAdmissions(hvhFiles);
      if (options?.selectFiles && admitted.length > 0) selectFiles(admitted);
      return admitted;
    },
    [enablePersistence, indexedDB, dispatchWithUnlock, awaitAdmissions],
  );

  const addHVHFileStubsAction = useCallback(
    async (
      hvhFileStubs: HVHFileStub[],
      options?: { insertAfterPageId?: string; selectFiles?: boolean },
    ): Promise<HVHFile[]> => {
      
      const result = await addHVHFileStubs(
        hvhFileStubs,
        options,
        stateRef,
        filesRef,
        dispatchWithUnlock,
        lifecycleManager,
      );

      const admitted = await awaitAdmissions(result);
      if (options?.selectFiles && admitted.length > 0) selectFiles(admitted);
      return admitted;
    },
    [dispatchWithUnlock, awaitAdmissions],
  );

  const reconcileOpenFilesAction = useCallback(
    (locations: string[]) =>
      reconcileOpenFilesAt(locations, stateRef, filesRef, lifecycleManager),
    [],
  );

  const baseActions = useMemo(
    () => createFileActions(dispatchWithUnlock),
    [dispatchWithUnlock],
  );

  const consumeFilesWrapper = useCallback(
    async (
      inputFileIds: FileId[],
      outputHVHFiles: HVHFile[],
      outputHVHFileStubs: HVHFileStub[],
      options?: { silent?: boolean },
    ): Promise<FileId[]> => {
      for (const file of outputHVHFiles) bindPdfAccess(file, file.fileId);
      await consumeFiles(
        inputFileIds,
        outputHVHFiles,
        outputHVHFileStubs,
        filesRef,
        dispatchWithUnlock,
        options,
      );
      const admitted = await awaitAdmissions(outputHVHFiles);
      return admitted.map((file) => file.fileId);
    },
    [dispatchWithUnlock, awaitAdmissions],
  );

  const pendingMetadataHydrations = useRef(new Set<FileId>());
  useEffect(() => {
    for (const fileId of pendingMetadataHydrations.current) {
      const file = filesRef.current.get(fileId);
      if (!file) pendingMetadataHydrations.current.delete(fileId);
      else if (state.files.byId[fileId]) {
        pendingMetadataHydrations.current.delete(fileId);
        hydrateMetadataFor(
          fileId,
          createHVHFile(file, fileId),
          stateRef,
          lifecycleManager,
        );
      }
    }
  }, [state.files, lifecycleManager]);

  const runSessionUnlock = useCallback(
    async (
      fileId: FileId,
      password: string,
      signal?: AbortSignal,
    ): Promise<void> => {
      const file = filesRef.current.get(fileId);
      const pending = pendingAdmissions.current.get(fileId);
      const parentStub = pending?.stub ?? stateRef.current.files.byId[fileId];

      if (!file || !parentStub) {
        throw new Error(
          t(
            "encryptedPdfUnlock.missingFile",
            "The selected file is no longer available.",
          ),
        );
      }

      const access = await inspectLocalPdfAccess(file, password, signal);
      if (signal?.aborted || filesRef.current.get(fileId) !== file) {
        return;
      }
      if (
        (ownerRequests.current.has(fileId) || getPdfAccess(file)?.encrypted) &&
        !access.ownerAuthenticated
      ) {
        throw new Error(
          t(
            "encryptedPdfUnlock.ownerRequired",
            "Enter the permissions password to allow restricted actions.",
          ),
        );
      }
      rememberPdfAccess(file, access);
      bindPdfAccess(file, fileId);
      const metadata =
        password === ""
          ? createProcessedFile(access.pageCount)
          : await generateProcessedFileMetadata(file);
      if (signal?.aborted || filesRef.current.get(fileId) !== file) return;
      const updates: Partial<HVHFileStub> = {
        processedFile: {
          ...metadata,
          pages: metadata?.pages ?? [],
          totalPages: access.pageCount,
          isEncrypted: access.encrypted,
          requiresOpeningPassword: access.requiresOpeningPassword,
        },
        ...(metadata?.thumbnailUrl !== undefined
          ? { thumbnailUrl: metadata.thumbnailUrl }
          : {}),
      };
      if (password === "") pendingMetadataHydrations.current.add(fileId);
      if (pending) {
        pending.stub = { ...parentStub, ...updates };
        if (pending.publishOnUnlock)
          dispatch({
            type: "ADD_FILES",
            payload: { hvhFileStubs: [pending.stub] },
          });
      } else {
        dispatch({
          type: "UPDATE_FILE_RECORD",
          payload: { id: fileId, updates },
        });
      }
      pendingAdmissions.current.delete(fileId);
      pending?.resolve(true);
      ownerRequests.current.get(fileId)?.resolve(true);
      ownerRequests.current.delete(fileId);
    },
    [t],
  );

  const inspectOpening = useEffectEvent(
    (fileId: FileId, controller: AbortController) => {
      if (getPdfAccess(fileId) || ownerRequests.current.has(fileId)) return;
      const pending = pendingAdmissions.current.get(fileId);
      const stub = pending?.stub ?? stateRef.current.files.byId[fileId];
      if (!stub || stub.processedFile?.requiresOpeningPassword === true) return;
      protectionOperation.current = controller;
      setOpeningInspection({ fileId });
      
      void runSessionUnlock(fileId, "", controller.signal)
        .then(() => {
          if (!controller.signal.aborted) {
            setOpeningInspection(null);
            setActiveEncryptedFileId(null);
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof Error && "code" in error && error.code === 4) {
            const processedFile = {
              ...stub.processedFile,
              pages: stub.processedFile?.pages ?? [],
              requiresOpeningPassword: true,
            };
            if (pending) pending.stub = { ...pending.stub, processedFile };
            else
              dispatch({
                type: "UPDATE_FILE_RECORD",
                payload: { id: fileId, updates: { processedFile } },
              });
            if (enablePersistence)
              void fileStorage
                .updateFileMetadata(fileId, { requiresOpeningPassword: true })
                .catch(() => {});
            setOpeningInspection(null);
          } else {
            setOpeningInspection({
              fileId,
              error: t(
                "encryptedPdfUnlock.inspectionFailed",
                "Unable to check this PDF's permissions. Try again.",
              ),
            });
          }
        });
    },
  );

  useEffect(() => {
    if (!activeEncryptedFileId) return;
    const controller = new AbortController();
    inspectOpening(activeEncryptedFileId, controller);
    return () => controller.abort();
  }, [activeEncryptedFileId, inspectionAttempt]);

  const admitProtectionCopy = useCallback(
    async (fileId: FileId, file: File, copy: File, copyAccess: PdfAccess) => {
      const pending = pendingAdmissions.current.get(fileId);
      const sourceStub = pending?.stub ?? stateRef.current.files.byId[fileId];
      if (!sourceStub || filesRef.current.get(fileId) !== file) {
        throw new Error(
          t(
            "encryptedPdfUnlock.missingFile",
            "The selected file is no longer available.",
          ),
        );
      }
      rememberPdfAccess(copy, copyAccess);
      const generatedMetadata = await generateProcessedFileMetadata(copy);
      const metadata = {
        ...generatedMetadata,
        pages: generatedMetadata?.pages ?? [],
        isEncrypted: copyAccess.encrypted,
      };
      if (filesRef.current.get(fileId) !== file) return;
      const stub = createChildStub(
        sourceStub,
        { toolId: "removePassword", timestamp: Date.now() },
        copy,
        metadata?.thumbnailUrl,
        metadata,
      );
      
      stub.localFilePath = undefined;
      stub.isDirty = undefined;
      stub.diskSyncedSize = undefined;
      stub.diskSyncedModifiedMs = undefined;
      stub.blobUrl = undefined;
      const output = createHVHFile(copy, stub.id);
      await consumeFiles(
        [fileId],
        [output],
        [stub],
        filesRef,
        pending && !pending.publishOnUnlock ? () => {} : dispatchWithUnlock,
      );
      if (pending) pending.stub = stub;
      pendingAdmissions.current.delete(fileId);
      pending?.resolve(output);
      indexedDB?.bumpRevision?.();
    },
    [t, dispatchWithUnlock, indexedDB],
  );

  const runUnprotectedCopy = useCallback(
    async (fileId: FileId): Promise<void> => {
      const access = getPdfAccess(fileId);
      if (!access || !hasPdfPermissionOverride(access))
        throw new Error(
          t(
            "encryptedPdfUnlock.ownerRequired",
            "Enter the permissions password to continue.",
          ),
        );
      if (signedPdfEditsBlocked(access)) throw new SignedPdfEditsBlockedError();
      const file = filesRef.current.get(fileId);
      if (!file)
        throw new Error(
          t(
            "encryptedPdfUnlock.missingFile",
            "The selected file is no longer available.",
          ),
        );
      const form = buildRemovePasswordFormData(
        { password: access.password },
        file,
      );
      form.set("removeAll", "true");
      const response = await apiClient.post<Blob>(
        "/api/v1/security/remove-password",
        form,
        {
          responseType: "blob",
          suppressErrorToast: true,
        },
      );
      if (filesRef.current.get(fileId) !== file) return;
      const copy = new File(
        [response.data],
        `${file.name.replace(/\.pdf$/i, "")}_unprotected.pdf`,
        {
          type: "application/pdf",
        },
      );
      const copyAccess = await inspectLocalPdfAccess(
        copy,
        "",
        pdfAccessLifetime(file),
      );
      if (copyAccess.encrypted)
        throw new Error(
          t(
            "encryptedPdfUnlock.securityChangeFailed",
            "Unable to change protection. Check the permissions password and the new security settings.",
          ),
        );
      await admitProtectionCopy(fileId, file, copy, copyAccess);
    },
    [admitProtectionCopy, t],
  );

  const runUnprotectedCopyRef = useRef(runUnprotectedCopy);
  runUnprotectedCopyRef.current = runUnprotectedCopy;

  const handleRemoveOpeningPassword = useCallback(async () => {
    if (!activeEncryptedFileId || isUnlocking || !unlockPassword) return;
    const fileId = activeEncryptedFileId;
    const file = filesRef.current.get(fileId);
    if (!file) return;
    setIsUnlocking(true);
    setUnlockError(null);
    const { signal, dispose } = combineAbortSignals([
      pdfAccessLifetime(file),
      ...(protectionOperation.current
        ? [protectionOperation.current.signal]
        : []),
    ]);
    try {
      const access = await inspectLocalPdfAccess(file, unlockPassword, signal);
      if (filesRef.current.get(fileId) !== file) return;
      if (signedPdfEditsBlocked(access)) throw new SignedPdfEditsBlockedError();
      if (openingPasswordToRemove === null) {
        if (!access.ownerAuthenticated) {
          setOpeningPasswordToRemove(unlockPassword);
          setUnlockPassword("");
          return;
        }
      } else if (!access.ownerAuthenticated) {
        throw new Error(
          t(
            "encryptedPdfUnlock.ownerRequired",
            "Enter the permissions password to continue.",
          ),
        );
      }
      const form = buildRemovePasswordFormData(
        { password: openingPasswordToRemove ?? unlockPassword },
        file,
      );
      
      form.set("sourcePassword", access.password);
      const response = await apiClient.post<Blob>(
        "/api/v1/security/remove-password",
        form,
        {
          responseType: "blob",
          suppressErrorToast: true,
          signal,
        },
      );
      if (filesRef.current.get(fileId) !== file) return;
      const copy = new File(
        [response.data],
        `${file.name.replace(/\.pdf$/i, "")}_password_removed.pdf`,
        {
          type: "application/pdf",
        },
      );
      const copyAccess = await inspectLocalPdfAccess(copy, "", signal);
      await admitProtectionCopy(fileId, file, copy, copyAccess);
      setActiveEncryptedFileId(null);
    } catch (error) {
      if (signal.aborted) return;
      setUnlockError(
        error instanceof SignedPdfEditsBlockedError
          ? error.message
          : await handlePasswordError(
              error,
              t("encryptedPdfUnlock.incorrectPassword", "Incorrect password"),
              t(
                "removePassword.error.failed",
                "An error occurred while removing the password from the PDF.",
              ),
            ),
      );
    } finally {
      dispose();
      setIsUnlocking(false);
    }
  }, [
    activeEncryptedFileId,
    isUnlocking,
    unlockPassword,
    openingPasswordToRemove,
    admitProtectionCopy,
    t,
  ]);

  const handleUnlockSubmit = useCallback(async () => {
    if (!activeEncryptedFileId || isUnlocking) return;
    if (unlockPassword.length === 0) {
      setUnlockError(
        t("encryptedPdfUnlock.required", "Enter the password to continue."),
      );
      return;
    }

    setIsUnlocking(true);
    setUnlockError(null);
    try {
      const requestedAction = ownerRequests.current.has(activeEncryptedFileId);
      await runSessionUnlock(activeEncryptedFileId, unlockPassword);
      const fileName = stateRef.current.files.byId[activeEncryptedFileId]?.name;
      if (!requestedAction)
        alert({
          alertType: "success",
          title: getPdfAccess(activeEncryptedFileId)?.ownerAuthenticated
            ? t(
                "encryptedPdfUnlock.permissionsUnlocked",
                "Permissions unlocked for this session",
              )
            : t("encryptedPdfUnlock.sessionSuccessTitle", "PDF opened"),
          body: fileName
            ? t("encryptedPdfUnlock.sessionSuccessBodyWithName", {
                defaultValue: "Protection retained for {{fileName}}.",
                fileName,
              })
            : t(
                "encryptedPdfUnlock.sessionSuccessBody",
                "Protection retained.",
              ),
          privateBody: Boolean(fileName),
          expandable: false,
          isPersistentPopup: false,
        });
      setActiveEncryptedFileId(null);
    } catch (error) {
      const errorMessage = await handlePasswordError(
        error,
        t("encryptedPdfUnlock.incorrectPassword", "Incorrect password"),
        t(
          "encryptedPdfUnlock.sessionFailed",
          "Unable to verify this password. Please try again.",
        ),
      );
      setUnlockError(errorMessage);
    } finally {
      setIsUnlocking(false);
    }
  }, [activeEncryptedFileId, unlockPassword, isUnlocking, runSessionUnlock, t]);

  const handleUnlockAll = useCallback(async () => {
    if (!activeEncryptedFileId) return;
    const pw = unlockPassword;
    if (!pw) {
      setUnlockError(
        t("encryptedPdfUnlock.required", "Enter the password to continue."),
      );
      return;
    }

    setIsUnlocking(true);
    setUnlockError(null);

    const allIds = [activeEncryptedFileId, ...encryptedQueue];
    let successCount = 0;
    const failedIds: FileId[] = [];

    for (const fileId of allIds) {
      try {
        await runSessionUnlock(fileId, pw);
        successCount++;
      } catch {
        failedIds.push(fileId);
      }
    }

    if (successCount > 0) {
      alert({
        alertType: "success",
        title: t("encryptedPdfUnlock.sessionSuccessTitle", "PDF unlocked"),
        body: t("encryptedPdfUnlock.unlockAllSuccess", {
          defaultValue: "Unlocked {{count}} file(s).",
          count: successCount,
        }),
        expandable: false,
        isPersistentPopup: false,
      });
    }

    if (failedIds.length > 0) {
      const failedNames = failedIds.map(
        (id) => stateRef.current.files.byId[id]?.name ?? id,
      );
      setUnlockError(
        t("encryptedPdfUnlock.unlockAllPartialFail", {
          defaultValue: "Wrong password for: {{names}}",
          names: failedNames.join(", "),
        }),
      );
      setEncryptedQueue(failedIds.slice(1));
      setActiveEncryptedFileId(failedIds[0]);
    } else {
      setEncryptedQueue([]);
      setActiveEncryptedFileId(null);
    }

    setIsUnlocking(false);
  }, [
    activeEncryptedFileId,
    encryptedQueue,
    unlockPassword,
    runSessionUnlock,
    t,
  ]);

  const undoConsumeFilesWrapper = useCallback(
    async (
      inputFiles: File[],
      inputHVHFileStubs: HVHFileStub[],
      outputFileIds: FileId[],
    ): Promise<void> => {
      return undoConsumeFiles(
        inputFiles,
        inputHVHFileStubs,
        outputFileIds,
        filesRef,
        dispatchWithUnlock,
        indexedDB,
      );
    },
    [indexedDB, dispatchWithUnlock],
  );

  const pinFileWrapper = useCallback(
    (file: HVHFile) => {
      baseActions.pinFile(file.fileId);
    },
    [baseActions],
  );

  const unpinFileWrapper = useCallback(
    (file: HVHFile) => {
      baseActions.unpinFile(file.fileId);
    },
    [baseActions],
  );

  const unlockPreviewPdf = useCallback<FileContextActions["unlockPreviewPdf"]>(
    async (file, password, signal) => {
      if (signal.aborted) return;
      const access = await inspectLocalPdfAccess(file, password, signal);
      if (signal.aborted) return;
      const storedAccess = rememberPdfAccess(file, access);
      signal.addEventListener(
        "abort",
        () => forgetPreviewPdfAccess(file, storedAccess),
        { once: true },
      );
    },
    [],
  );

  const actions = useMemo<FileContextActions>(
    () => ({
      ...baseActions,
      addFiles: addRawFiles,
      addFilesWithOptions,
      addHVHFileStubs: addHVHFileStubsAction,
      reconcileOpenFiles: reconcileOpenFilesAction,
      removeFiles: async (fileIds: FileId[], deleteFromStorage?: boolean) => {
        cancelPendingAdmissions(fileIds);
        forgetPdfAccess(fileIds);
        
        lifecycleManager.removeFiles(fileIds, stateRef);

        if (deleteFromStorage !== false) {
          void reportFilesRemoved(fileIds);
        }

        if (indexedDB && enablePersistence && deleteFromStorage !== false) {
          try {
            await indexedDB.deleteMultiple(fileIds);
          } catch (error) {
            console.error("Failed to delete files from IndexedDB:", error);
          }
        }
      },
      updateHVHFileStub: (
        fileId: FileId,
        updates: Partial<HVHFileStub>,
      ) => lifecycleManager.updateHVHFileStub(fileId, updates, stateRef),
      reorderFiles: (orderedFileIds: FileId[]) => {
        dispatch({ type: "REORDER_FILES", payload: { orderedFileIds } });
      },
      clearAllFiles: async () => {
        for (const request of ownerRequests.current.values())
          request.resolve(false);
        ownerRequests.current.clear();
        cancelPendingAdmissions([...pendingAdmissions.current.keys()]);
        clearPdfAccess();
        lifecycleManager.cleanupAllFiles();
        filesRef.current.clear();
        dispatch({ type: "RESET_CONTEXT" });

        // Don't clear IndexedDB automatically - only clear in-memory state
        // IndexedDB should only be cleared when explicitly requested by user
      },
      clearRecentFiles: async (
        fileIds: FileId[],
        spare: ReadonlySet<string> = new Set(),
      ) => {

        const stored = new Map(
          (await fileStorage.getAllHVHFileStubs()).map((s) => [s.id, s]),
        );
        const targets = fileIds.filter((id) => {
          const stub = stored.get(id);
          return (
            !spare.has(id) && stub?.folderId == null && stub?.isLeaf !== false
          );
        });
        
        const orphans = (await fileStorage.orphanedAncestorIds(targets)).filter(
          (id) => !spare.has(id),
        );
        const doomed = [...targets, ...orphans];
        if (indexedDB && enablePersistence) {
          await indexedDB.deleteMultiple(doomed);
        }
        cancelPendingAdmissions(doomed);
        forgetPdfAccess(doomed);
        lifecycleManager.removeFiles(doomed, stateRef);
        void reportFilesRemoved(doomed);
        return doomed;
      },
      clearAllData: async () => {
        for (const request of ownerRequests.current.values())
          request.resolve(false);
        ownerRequests.current.clear();
        cancelPendingAdmissions([...pendingAdmissions.current.keys()]);
        clearPdfAccess();
        
        lifecycleManager.cleanupAllFiles();
        filesRef.current.clear();
        dispatch({ type: "RESET_CONTEXT" });

        if (indexedDB && enablePersistence) {
          try {
            await indexedDB.clearAll();
          } catch (error) {
            console.error("Failed to clear IndexedDB:", error);
          }
        }
      },
      
      pinFile: pinFileWrapper,
      unpinFile: unpinFileWrapper,
      consumeFiles: consumeFilesWrapper,
      undoConsumeFiles: undoConsumeFilesWrapper,
      setHasUnsavedChanges,
      trackBlobUrl: lifecycleManager.trackBlobUrl,
      cleanupFile: (fileId: FileId) =>
        lifecycleManager.cleanupFile(fileId, stateRef),
      scheduleCleanup: (fileId: FileId, delay?: number) =>
        lifecycleManager.scheduleCleanup(fileId, delay, stateRef),
      openEncryptedUnlockPrompt: promptEncryptedUnlock,
      requestPdfOwnerAccess: (fileId, action, preservationReason) => {
        if (!filesRef.current.has(fileId)) return Promise.resolve(false);
        if (
          preservationReason
            ? getPdfAccess(fileId)?.ownerAuthenticated
            : hasPdfPermissionOverride(getPdfAccess(fileId))
        )
          return Promise.resolve(true);
        const existing = ownerRequests.current.get(fileId);
        if (existing) return existing.promise;
        let resolve!: (allowed: boolean) => void;
        const promise = new Promise<boolean>((settle) => {
          resolve = settle;
        });
        ownerRequests.current.set(fileId, {
          action,
          preservationReason,
          promise,
          resolve,
        });
        promptEncryptedUnlock(fileId);
        return promise;
      },
      createUnprotectedCopy: (fileId) => runUnprotectedCopyRef.current(fileId),
      unlockPreviewPdf,
    }),
    [
      baseActions,
      addRawFiles,
      addHVHFileStubsAction,
      reconcileOpenFilesAction,
      lifecycleManager,
      setHasUnsavedChanges,
      consumeFilesWrapper,
      undoConsumeFilesWrapper,
      pinFileWrapper,
      unpinFileWrapper,
      indexedDB,
      enablePersistence,
      promptEncryptedUnlock,
      unlockPreviewPdf,
      cancelPendingAdmissions,
    ],
  );

  const listenersRef = useRef<Set<() => void>>(new Set());
  const store = useMemo<FileStateStore>(
    () => ({
      getState: () => stateRef.current,
      subscribe: (listener) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
      selectors,
    }),
    [selectors],
  );

  useLayoutEffect(() => {
    for (const listener of listenersRef.current) listener();
  }, [state]);

  const actionsValue = useMemo<FileContextActionsValue>(
    () => ({
      actions,
      dispatch: dispatchWithUnlock,
    }),
    [actions, dispatchWithUnlock],
  );

  const activeEncryptedStub = activeEncryptedFileId
    ? (pendingAdmissions.current.get(activeEncryptedFileId)?.stub ??
      state.files.byId[activeEncryptedFileId])
    : undefined;
  const isUnlockModalOpen = Boolean(
    activeEncryptedFileId && activeEncryptedStub,
  );

  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      
      queueMicrotask(() => {
        if (!mountedRef.current) {
          for (const request of ownerRequests.current.values())
            request.resolve(false);
          ownerRequests.current.clear();
          for (const pending of pendingAdmissions.current.values())
            pending.resolve(false);
          pendingAdmissions.current.clear();
          clearPdfAccess();
          lifecycleManager.destroy();
        }
      });
    };
  }, [lifecycleManager]);

  return (
    <FileStoreContext.Provider value={store}>
      <FileActionsContext.Provider value={actionsValue}>
        {children}
        <ZipWarningModal
          opened={confirmationState.opened}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          fileCount={confirmationState.fileCount}
          zipFileName={confirmationState.fileName}
        />
        <EncryptedPdfUnlockModal
          sessionUnlock
          preservationReason={
            openingPasswordToRemove !== null
              ? t(
                  "encryptedPdfUnlock.retainOwnerVerification",
                  "Verify the permissions password to keep it unchanged while removing the opening password. This will not remove it.",
                )
              : activeEncryptedFileId
                ? ownerRequests.current.get(activeEncryptedFileId)
                    ?.preservationReason
                : undefined
          }
          ownerUnlock={
            openingPasswordToRemove !== null ||
            (!!activeEncryptedFileId &&
              (ownerRequests.current.has(activeEncryptedFileId) ||
                !!getPdfAccess(activeEncryptedFileId)))
          }
          actionLabel={
            activeEncryptedFileId
              ? ownerRequests.current.get(activeEncryptedFileId)?.action
              : undefined
          }
          opened={isUnlockModalOpen}
          fileName={activeEncryptedStub?.name}
          password={unlockPassword}
          inspection={
            openingInspection?.fileId === activeEncryptedFileId
              ? {
                  error: openingInspection.error,
                  retry: () => setInspectionAttempt((attempt) => attempt + 1),
                }
              : undefined
          }
          errorMessage={unlockError}
          isProcessing={isUnlocking}
          remainingCount={encryptedQueue.length}
          onPasswordChange={setUnlockPassword}
          onUnlock={() =>
            void (openingPasswordToRemove !== null
              ? handleRemoveOpeningPassword()
              : handleUnlockSubmit())
          }
          onRemovePassword={() => void handleRemoveOpeningPassword()}
          onUnlockAll={
            openingPasswordToRemove !== null ? undefined : handleUnlockAll
          }
          onSkip={handleUnlockSkip}
        />
      </FileActionsContext.Provider>
    </FileStoreContext.Provider>
  );
}

export function FileContextProvider({
  children,
  enableUrlSync = true,
  enablePersistence = true,
}: FileContextProviderProps) {
  if (enablePersistence) {
    return (
      <IndexedDBProvider>
        <FileContextInner
          enableUrlSync={enableUrlSync}
          enablePersistence={enablePersistence}
        >
          {children}
        </FileContextInner>
      </IndexedDBProvider>
    );
  } else {
    return (
      <FileContextInner
        enableUrlSync={enableUrlSync}
        enablePersistence={enablePersistence}
      >
        {children}
      </FileContextInner>
    );
  }
}

export {
  useFileState,
  useFileActions,
  useFileSelector,
  useFileSelectors,
  useFileIndex,
  shallowEqual,
  useCurrentFile,
  useFileSelection,
  useFileManagement,
  useFileUI,
  useHVHFileStub,
  useAllFiles,
  useSelectedFiles,
  
  useFileContext,
} from "@editor/contexts/file/fileHooks";
