import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { SpreadMode } from "@embedpdf/plugin-spread/react";
import type { ZoomLevel } from "@embedpdf/plugin-zoom/react";
import { Box, Center, Text, Stack } from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import {
  useAllFiles,
  useFileSelector,
  useFileSelectors,
  useFileActions,
} from "@editor/contexts/FileContext";
import { useFileWithUrl } from "@editor/hooks/useFileWithUrl";
import { ZoomMode } from "@embedpdf/plugin-zoom/react";
import type {
  DocumentRestoreEvent,
  DocumentRestoreRequest,
} from "@editor/components/viewer/DocumentRestoreBridge";
import { useViewer } from "@editor/contexts/ViewerContext";
import { LocalEmbedPDF } from "@editor/components/viewer/LocalEmbedPDF";
import { PdfProtectionStatus } from "@editor/components/viewer/PdfProtectionStatus";
import { usePdfAccess } from "@editor/hooks/usePdfAccess";
import { canPrintPdf, pdfEditingLocked } from "@editor/services/pdfPermissions";
import { PdfPreviewUnlockGate } from "@editor/components/viewer/PdfPreviewUnlockGate";
import { PdfViewerToolbar } from "@editor/components/viewer/PdfViewerToolbar";
import { PdfAiAssistant } from "@editor/components/viewer/PdfAiAssistant";
import { ThumbnailSidebar } from "@editor/components/viewer/ThumbnailSidebar";
import { BookmarkSidebar } from "@editor/components/viewer/BookmarkSidebar";
import { AttachmentSidebar } from "@editor/components/viewer/AttachmentSidebar";
import { LayerSidebar } from "@editor/components/viewer/LayerSidebar";
import {
  useNavigationGuard,
  useNavigationState,
} from "@editor/contexts/NavigationContext";
import { useSignature } from "@editor/contexts/SignatureContext";
import type {
  SignaturePreview,
  SignatureOverlayAPI,
} from "@editor/components/viewer/viewerTypes";
import { createHVHFilesAndStubs } from "@editor/services/fileStubHelpers";
import { rememberPlainPdfExport } from "@editor/services/pdfAccessService";
import { assertSignedPdfsEditable } from "@editor/services/pdfSessionUnlock";
import { hasUnsavedWork } from "@editor/services/unsavedWork";
import {
  isHVHFile,
  getFormFillFileId,
  type HVHFile,
  documentBytesReplaced,
  type DocumentIdentity,
} from "@editor/types/fileContext";
import { useViewerWorkbenchBarButtons } from "@editor/components/viewer/useViewerWorkbenchBarButtons";
import { StampPlacementOverlay } from "@editor/components/viewer/StampPlacementOverlay";
import {
  RulerOverlay,
  type RulerOverlayHandle,
} from "@editor/components/viewer/RulerOverlay";
import { useWheelZoom } from "@editor/hooks/useWheelZoom";
import { useDocumentLoadWaiter } from "@editor/components/viewer/useDocumentLoadWaiter";
import { useViewerKeyCommand } from "@editor/hooks/useViewerKeyCommand";
import { useMeasurementManager } from "@editor/hooks/useMeasurementManager";
import { ScaleCalibrationDialog } from "@editor/components/viewer/ScaleCalibrationDialog";
import { usePolicyFileBadges } from "@editor/hooks/usePolicyFileBadges";
import { alert } from "@editor/components/toast";
import { useAppConfig } from "@editor/contexts/AppConfigContext";

export interface EmbedPdfViewerProps {
  onClose?: () => void;
  previewFile?: File | null;
  
  signaturePreviews?: SignaturePreview[];
  
  readOnlySignaturePreviews?: SignaturePreview[];
  signaturePreviewsReadOnly?: boolean;
  signaturePlacementMode?: boolean;
  signaturePlacementData?: string;
  signaturePlacementType?: "canvas" | "image" | "text";
  onSignaturePreviewsChange?: (previews: SignaturePreview[]) => void;
  signatureOverlayApiRef?: React.RefObject<SignatureOverlayAPI | null>;
  
  portfolioPinned?: boolean;
}

const documentCacheKey = (file: HVHFile): string =>
  `${file.fileId}|${file.quickKey}`;

const RESTORE_SETTLE_CAP_MS = 15_000;
const HIDE_CAP_MS = 5_000;

const findScrollableAncestor = (el: HTMLElement | null): HTMLElement | null => {
  let node = el?.parentElement ?? null;
  while (node) {
    const style = getComputedStyle(node);
    if (
      node.scrollHeight > node.clientHeight + 5 &&
      /auto|scroll/.test(style.overflowY)
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

const EmbedPdfViewerContent = ({
  onClose,
  previewFile,
  signaturePreviews,
  readOnlySignaturePreviews,
  signaturePreviewsReadOnly,
  signaturePlacementMode,
  signaturePlacementData,
  signaturePlacementType,
  onSignaturePreviewsChange,
  signatureOverlayApiRef,
  portfolioPinned,
  onPasswordRequired,
}: EmbedPdfViewerProps & { onPasswordRequired?: () => void }) => {
  const { t } = useTranslation();
  const { config: appConfig } = useAppConfig();
  const mustSignIn = false;
  const viewerRef = React.useRef<HTMLDivElement>(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);
  const [isViewerHovered, setIsViewerHovered] = React.useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = React.useState(false);

  const {
    isThumbnailSidebarVisible,
    toggleThumbnailSidebar,
    isBookmarkSidebarVisible,
    isAttachmentSidebarVisible,
    isLayerSidebarVisible,
    setHasLayers,
    isSearchInterfaceVisible,
    searchInterfaceActions,
    zoomActions,
    scrollActions,
    panActions: _panActions,
    rotationActions,
    getScrollState,
    getSpreadState,
    getZoomState,
    registerImmediateZoomUpdate,
    getRotationState,
    zoomRestorePendingRef,
    notifyZoomRestoreSettled,
    setAnnotationMode,
    isAnnotationsVisible,
    exportActions,
    printActions,
    selectionActions,
    setApplyChanges,
    applyChanges: viewerApplyChanges,
    pdfRenderMode,
    cyclePdfRenderMode,
    setActiveFileIndex: _setActiveFileIndex,
    activeFileId,
    setActiveFileId,
  } = useViewer();

  const scrollState = getScrollState();
  const rotationState = getRotationState();

  const initialRotationRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      initialRotationRef.current === null &&
      rotationState.rotation !== undefined
    ) {
      initialRotationRef.current = rotationState.rotation;
    }
  }, [rotationState.rotation]);

  const {
    applySignaturesRef,
    signatureApiRef,
    annotationApiRef,
    historyApiRef,
    signatureConfig,
    isPlacementMode,
    isApplyingSignatures,
    signaturesApplied,
  } = useSignature();

  const hasAnnotationChangesRef = useRef(false);

  const historyRevisionRef = useRef(0);
  const [aiRevision, setAiRevision] = useState(0);
  const savedHistoryRevisionRef = useRef(0);
  const suppressHistoryDirtyRef = useRef(false);

  const lastKnownScrollPageRef = useRef<number>(1);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const scrollRestoreAttemptsRef = useRef<number>(0);

  const pendingRotationRestoreRef = useRef<number | null>(null);
  const pendingZoomRestoreRef = useRef<ZoomLevel | null>(null);
  const pendingSpreadRestoreRef = useRef<SpreadMode | null>(null);
  const [restoreRequest, setRestoreRequest] =
    useState<DocumentRestoreRequest | null>(null);
  const replacementLayoutReadyRef = useRef(false);
  
  const replacementTotalPagesRef = useRef(0);
  
  const pluginScrollsRef = useRef(0);
  const restoreCapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const settleZoomRestore = useCallback(() => {
    zoomRestorePendingRef.current = false;
    notifyZoomRestoreSettled();
  }, [zoomRestorePendingRef, notifyZoomRestoreSettled]);

  const pendingScrollPositionRef = useRef<{
    page: number;
    offsetPx: number | null;
    offsetFraction: number | null;
    pageHeight: number | null;
    element: HTMLElement | null;
    scroller: HTMLElement | null;
    expectSwap: boolean;
  } | null>(null);
  const pendingScrollSwappedRef = useRef(false);

  const skipReloadContentKeyRef = useRef<string | null>(null);
  const [restoreTick, setRestoreTick] = useState(0);
  const [restorePending, setRestorePending] = useState(false);
  const hiddenScrollerRef = useRef<HTMLElement | null>(null);
  const hideCapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swapTargetRef = useRef<number | null>(null);
  const swapLayoutRef = useRef<string | null>(null);
  
  const documentSwappedRef = useRef(false);
  const scrollIntentCleanupRef = useRef<(() => void) | null>(null);

  const revealSwappedDocument = useCallback(() => {
    if (hideCapTimerRef.current !== null) {
      clearTimeout(hideCapTimerRef.current);
      hideCapTimerRef.current = null;
    }
    const scroller = hiddenScrollerRef.current;
    if (scroller) {
      scroller.style.visibility = "";
      hiddenScrollerRef.current = null;
    }
  }, []);

  const detachScrollIntentListeners = useCallback(() => {
    scrollIntentCleanupRef.current?.();
    scrollIntentCleanupRef.current = null;
  }, []);

  const clearRestoreCap = useCallback(() => {
    if (restoreCapTimerRef.current !== null) {
      clearTimeout(restoreCapTimerRef.current);
      restoreCapTimerRef.current = null;
    }
  }, []);

  const clearPendingScrollRestore = useCallback(() => {
    pendingScrollPositionRef.current = null;
    detachScrollIntentListeners();
    revealSwappedDocument();
    setRestorePending(false);
  }, [detachScrollIntentListeners, revealSwappedDocument]);

  const finishScrollRestore = useCallback(() => {
    pendingScrollRestoreRef.current = null;
    scrollRestoreAttemptsRef.current = 0;
    swapTargetRef.current = null;
    swapLayoutRef.current = null;
    clearPendingScrollRestore();
  }, [clearPendingScrollRestore]);

  const completeRestore = useCallback(() => {
    clearRestoreCap();
    documentSwappedRef.current = false;
    replacementLayoutReadyRef.current = false;
    replacementTotalPagesRef.current = 0;
    pluginScrollsRef.current = 0;
    setRestoreRequest(null);
    finishScrollRestore();
  }, [clearRestoreCap, finishScrollRestore]);

  const abandonRestore = useCallback(() => {
    pendingZoomRestoreRef.current = null;
    pendingSpreadRestoreRef.current = null;
    pendingRotationRestoreRef.current = null;
    if (zoomRestorePendingRef.current) settleZoomRestore();
    completeRestore();
  }, [zoomRestorePendingRef, settleZoomRestore, completeRestore]);

  const armRestoreCap = useCallback(() => {
    clearRestoreCap();
    restoreCapTimerRef.current = setTimeout(() => {
      restoreCapTimerRef.current = null;
      console.warn(
        "[EmbedPdfViewer] Carried view state never settled on the replacement; showing it as is.",
      );
      abandonRestore();
    }, RESTORE_SETTLE_CAP_MS);
  }, [clearRestoreCap, abandonRestore]);

  const attachScrollIntentListeners = useCallback(() => {
    const scroller = pendingScrollPositionRef.current?.scroller;
    if (!scroller || scrollIntentCleanupRef.current) return;
    const release = () => finishScrollRestore();
    const events = ["wheel", "touchstart", "pointerdown", "keydown"];
    for (const name of events) {
      scroller.addEventListener(name, release, { passive: true });
    }
    scrollIntentCleanupRef.current = () => {
      for (const name of events) {
        scroller.removeEventListener(name, release);
      }
    };
  }, [finishScrollRestore]);

  const hideSwappedDocument = useCallback(
    (scroller: HTMLElement | null) => {
      if (!scroller || hiddenScrollerRef.current === scroller) return;
      revealSwappedDocument();
      hiddenScrollerRef.current = scroller;
      scroller.style.visibility = "hidden";
      
      hideCapTimerRef.current = setTimeout(() => {
        hideCapTimerRef.current = null;
        revealSwappedDocument();
        if (zoomRestorePendingRef.current) settleZoomRestore();
      }, HIDE_CAP_MS);
    },
    [revealSwappedDocument, zoomRestorePendingRef, settleZoomRestore],
  );

  const queueScrollRestore = useCallback(
    (page: number, expectSwap = false) => {
      pendingScrollRestoreRef.current = page;
      scrollRestoreAttemptsRef.current = 0;
      pendingScrollSwappedRef.current = false;

      const element = document.querySelector<HTMLElement>(
        `[data-page-index="${page - 1}"]`,
      );
      const scroller = findScrollableAncestor(element);
      if (!element || !scroller) {
        pendingScrollPositionRef.current = null;
        swapTargetRef.current = null;
        swapLayoutRef.current = null;
        documentSwappedRef.current = false;
        return;
      }
      const scrollerTop = scroller.getBoundingClientRect().top;
      const pageTopInContent =
        element.getBoundingClientRect().top - scrollerTop + scroller.scrollTop;
      const offsetPx = scroller.scrollTop - pageTopInContent;
      const offsetFraction =
        element.clientHeight > 0 ? offsetPx / element.clientHeight : 0;
      pendingScrollPositionRef.current = {
        page,
        offsetPx,
        offsetFraction,
        pageHeight: element.clientHeight,
        element,
        scroller,
        expectSwap,
      };
      setRestorePending(true);
      armRestoreCap();
      swapTargetRef.current = null;
      swapLayoutRef.current = null;
      documentSwappedRef.current = false;
    },
    [armRestoreCap],
  );

  const resolvePendingScrollPage = useCallback(() => {
    const pending = pendingScrollPositionRef.current;
    if (!pending) return null;
    if (pending.expectSwap) {
      
      if (!replacementLayoutReadyRef.current) return null;
      
      if (pending.element?.isConnected) return null;
    }
    const totalPages = pending.expectSwap
      ? replacementTotalPagesRef.current
      : getScrollState().totalPages;
    if (totalPages < 1) return null;
    const targetPage = Math.min(pending.page, totalPages);
    const page = document.querySelector<HTMLElement>(
      `[data-page-index="${targetPage - 1}"]`,
    );
    if (!page) return null;
    pending.page = targetPage;
    return page;
  }, [getScrollState]);

  const applyScrollNow = useCallback((): boolean => {
    const pending = pendingScrollPositionRef.current;
    if (
      !pending ||
      pending.offsetPx === null ||
      pending.offsetFraction === null
    ) {
      finishScrollRestore();
      return false;
    }
    const pageEl = resolvePendingScrollPage();
    const scroller =
      pending.scroller && pending.scroller.isConnected
        ? pending.scroller
        : findScrollableAncestor(pageEl);
    if (!pageEl || !scroller) return false;
    pending.scroller = scroller;

    const layoutSignature = `${pageEl.clientHeight}|${scroller.scrollHeight}`;
    const lastTarget = swapTargetRef.current;
    if (
      layoutSignature === swapLayoutRef.current &&
      lastTarget !== null &&
      Math.abs(scroller.scrollTop - lastTarget) <= 1
    ) {
      return true;
    }
    const heightChanged =
      pending.pageHeight !== null &&
      Math.abs(pageEl.clientHeight - pending.pageHeight) > 1;
    const offset = heightChanged
      ? pending.offsetFraction * pageEl.clientHeight
      : pending.offsetPx;
    const scrollerTop = scroller.getBoundingClientRect().top;
    const pageTopInContent =
      pageEl.getBoundingClientRect().top - scrollerTop + scroller.scrollTop;
    const target = Math.max(0, pageTopInContent + offset);
    swapLayoutRef.current = layoutSignature;
    swapTargetRef.current = target;
    scroller.scrollTop = target;
    return true;
  }, [finishScrollRestore, resolvePendingScrollPage]);

  const applyPendingScrollPosition = useCallback((): boolean => {
    const pending = pendingScrollPositionRef.current;
    if (!pending) return false;

    const pageEl = resolvePendingScrollPage();
    if (!pageEl) {

      if (pending.expectSwap && documentSwappedRef.current) {
        hideSwappedDocument(pending.scroller);
      }
      return false;
    }
    if (!pendingScrollSwappedRef.current) {
      if (!pending.scroller?.isConnected) {
        pending.scroller = findScrollableAncestor(pageEl);
      }
      if (pending.expectSwap) {
        hideSwappedDocument(pending.scroller);
      }
      attachScrollIntentListeners();
    }
    if (!applyScrollNow()) return false;
    pendingScrollSwappedRef.current = true;
    return true;
  }, [
    applyScrollNow,
    hideSwappedDocument,
    attachScrollIntentListeners,
    resolvePendingScrollPage,
  ]);

  const { waitForDocument, documentReady, documentFailed } =
    useDocumentLoadWaiter();
  const applyChangesInFlightRef = useRef<Promise<void> | null>(null);

  const selectors = useFileSelectors();
  const { actions } = useFileActions();
  const { files: activeFiles } = useAllFiles();
  const activeFilesRef = useRef(activeFiles);
  activeFilesRef.current = activeFiles;
  const activeFileIds = activeFiles.map((f) => f.fileId);

  const {
    setHasUnsavedChanges,
    registerUnsavedChangesChecker,
    unregisterUnsavedChangesChecker,
    registerNavigationWarningHandlers,
    unregisterNavigationWarningHandlers,
  } = useNavigationGuard();

  const { selectedTool } = useNavigationState();

  const isInAnnotationTool =
    selectedTool === "sign" ||
    selectedTool === "addText" ||
    selectedTool === "addImage" ||
    selectedTool === "annotate";

  const shouldEnableAnnotations = true;

  useEffect(() => {
    if (scrollState.currentPage > 0) {
      lastKnownScrollPageRef.current = scrollState.currentPage;
    }
  }, [scrollState.currentPage]);

  useEffect(() => {
    if (isInAnnotationTool) {
      setAnnotationMode(true);
    }
  }, [isInAnnotationTool, setAnnotationMode]);
  const isPlacementOverlayActive = Boolean(
    isInAnnotationTool && isPlacementMode && signatureConfig,
  );

  const [signatureLineZoom, setSignatureLineZoom] = useState<number | null>(
    null,
  );
  useEffect(() => {
    if (selectedTool !== "sign") {
      setSignatureLineZoom(null);
      return;
    }
    setSignatureLineZoom(getZoomState()?.currentZoom ?? 1);
    const unregister = registerImmediateZoomUpdate((percent) => {
      setSignatureLineZoom(Math.max(percent / 100, 0.01));
    });
    return () => unregister?.();
  }, [selectedTool, getZoomState, registerImmediateZoomUpdate]);

  const currentFile = React.useMemo(() => {
    if (previewFile) {
      return previewFile;
    } else if (activeFiles.length > 0) {
      const byId = activeFileId
        ? activeFiles.find((f) => isHVHFile(f) && f.fileId === activeFileId)
        : null;
      return byId || activeFiles[0];
    }
    return null;
  }, [previewFile, activeFiles, activeFileId]);

  const currentFileId = React.useMemo(
    () => getFormFillFileId(currentFile),
    [currentFile],
  );

  const currentFileStableId =
    currentFile && isHVHFile(currentFile) ? currentFile.fileId : null;
  const previousActiveFileIdsRef = useRef(activeFileIds);
  
  useEffect(() => {
    const previousActiveFileIds = previousActiveFileIdsRef.current;
    previousActiveFileIdsRef.current = activeFileIds;
    if (
      !previewFile &&
      currentFileStableId &&
      currentFileStableId !== activeFileId &&
      (!activeFileId || previousActiveFileIds.some((id) => id === activeFileId))
    ) {
      setActiveFileId(currentFileStableId);
    }
  }, [
    previewFile,
    currentFileStableId,
    activeFileId,
    activeFileIds,
    setActiveFileId,
  ]);
  const fileWithUrl = useFileWithUrl(currentFile, currentFileId);

  const currentFileRootId = React.useMemo(() => {
    if (previewFile) {
      return `preview-${previewFile.name}|${previewFile.size}|${previewFile.lastModified}`;
    }
    if (currentFile && isHVHFile(currentFile)) {
      const stub = selectors.getHVHFileStub(currentFile.fileId);
      return stub?.originalFileId ?? stub?.id ?? currentFile.fileId;
    }
    return currentFileId;
  }, [previewFile, currentFile, currentFileId, selectors]);

  const effectiveFile = React.useMemo(() => {
    if (previewFile) {
      
      if (previewFile.size === 0) {
        return null;
      }
      return { file: previewFile, url: null };
    } else {
      return fileWithUrl;
    }
  }, [previewFile, fileWithUrl]);

  const isStoredFileEncrypted = useFileSelector((s) =>
    currentFile && isHVHFile(currentFile)
      ? s.files.byId[currentFile.fileId]?.processedFile?.isEncrypted === true
      : false,
  );
  const pdfAccess = usePdfAccess(previewFile ?? currentFile);
  const isCurrentFileEncrypted =
    isStoredFileEncrypted || Boolean(pdfAccess?.encrypted);
  const isCurrentFileLocked = isCurrentFileEncrypted && !pdfAccess;
  const canPrint = !isCurrentFileLocked && canPrintPdf(pdfAccess);

  const bookmarkCacheKey = React.useMemo(() => {
    if (currentFile && isHVHFile(currentFile)) {
      return documentCacheKey(currentFile);
    }

    if (previewFile) {
      const uniquePreviewId = `${previewFile.name}-${previewFile.size}-${previewFile.lastModified ?? "na"}`;
      return `preview-${uniquePreviewId}`;
    }

    if (effectiveFile?.url) {
      return effectiveFile.url;
    }

    if (effectiveFile?.file instanceof File) {
      const fileObj = effectiveFile.file;
      return `file-${fileObj.name}-${fileObj.size}-${fileObj.lastModified ?? "na"}`;
    }

    return undefined;
  }, [currentFile, effectiveFile, previewFile]);

  const allBookmarkCacheKeys = React.useMemo(() => {
    if (previewFile) {
      return [bookmarkCacheKey].filter(Boolean) as string[];
    }

    return activeFiles
      .map((file) => (isHVHFile(file) ? documentCacheKey(file) : undefined))
      .filter(Boolean) as string[];
  }, [activeFiles, previewFile, bookmarkCacheKey]);

  useWheelZoom({
    ref: viewerRef,
    onZoomIn: zoomActions.zoomIn,
    onZoomOut: zoomActions.zoomOut,
  });

  const viewerKeyCommand = useViewerKeyCommand();

  const policyFileBadges = usePolicyFileBadges();
  const policyEnforcing =
    !!activeFileId &&
    (policyFileBadges.get(activeFileId) ?? []).some((p) => p.enforcing);

  const policyEnforcingRef = useRef(false);
  policyEnforcingRef.current = policyEnforcing;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isApplyingSignatures) return;
      const mod = event.ctrlKey || event.metaKey;
      const target = event.target as Element | null;
      const isInTextInput =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (mod) {
        if (!isInTextInput) {
          const wasOverridden = viewerKeyCommand(event);
          if (!wasOverridden) {
            switch (event.key) {
              case "p":
              case "P":
                event.preventDefault();
                if (!policyEnforcingRef.current && canPrint) {
                  printActions.print();
                }
                return;
              case "a":
              case "A":
                
                event.preventDefault();
                {
                  const totalPages = getScrollState().totalPages;
                  if (totalPages > 0) {
                    void selectionActions.selectAll(totalPages);
                  }
                }
                return;
              case "=":
              case "+":
                event.preventDefault();
                zoomActions.zoomIn();
                return;
              case "-":
              case "_":
                event.preventDefault();
                zoomActions.zoomOut();
                return;
              case "0":
                event.preventDefault();
                zoomActions.requestZoom(ZoomMode.FitWidth);
                return;
            }
          }
        }
      }

      if (!isViewerHovered) return;

      if (mod) {
        switch (event.key) {
          case "f":
          case "F":
            event.preventDefault();
            if (isSearchInterfaceVisible) {
              window.dispatchEvent(new CustomEvent("refocus-search-input"));
            } else {
              searchInterfaceActions.open();
            }
            return;
          case "s":
          case "S":

            if (!event.shiftKey) {
              event.preventDefault();
              if (viewerApplyChanges && hasUnsavedWork()) {
                viewerApplyChanges();
              }
            }
            return;

          case "z":
          case "Z":
            
            event.preventDefault();
            if (event.shiftKey) {
              historyApiRef.current?.redo?.();
            } else {
              historyApiRef.current?.undo?.();
            }
            return;
          case "y":
          case "Y":
            
            event.preventDefault();
            historyApiRef.current?.redo?.();
            return;
        }
        return;
      }

      switch (event.key) {
        case "Home":
          if (isInTextInput) return;
          event.preventDefault();
          scrollActions.scrollToFirstPage();
          return;
        case "End":
          if (isInTextInput) return;
          event.preventDefault();
          scrollActions.scrollToLastPage();
          return;
        case "PageUp":
        case "ArrowLeft":
          if (isInTextInput || event.altKey) return;
          event.preventDefault();
          scrollActions.scrollToPreviousPage();
          return;
        case "PageDown":
        case "ArrowRight":
          if (isInTextInput || event.altKey) return;
          event.preventDefault();
          scrollActions.scrollToNextPage();
          return;
        case "Escape":
          if (isSearchInterfaceVisible) {
            event.preventDefault();
            searchInterfaceActions.close();
          }
          return;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isViewerHovered,
    isSearchInterfaceVisible,
    zoomActions,
    searchInterfaceActions,
    scrollActions,
    printActions,
    canPrint,
    exportActions,
    rotationActions,
    historyApiRef,
    viewerApplyChanges,
    cyclePdfRenderMode,
    viewerKeyCommand,
    isApplyingSignatures,
    selectionActions,
    getScrollState,
  ]);

  const documentIdentityRef = useRef<DocumentIdentity | null>(null);
  useEffect(() => {
    const previous = documentIdentityRef.current;
    const current =
      currentFileStableId && currentFileId
        ? { id: currentFileStableId, key: currentFileId }
        : null;
    documentIdentityRef.current = current;

    if (!documentBytesReplaced(previous, current)) return;

    hasAnnotationChangesRef.current = false;
    historyRevisionRef.current = 0;
    savedHistoryRevisionRef.current = 0;
    setHasUnsavedChanges(false);
  }, [currentFileStableId, currentFileId, setHasUnsavedChanges]);

  const previousSignaturesAppliedRef = useRef(signaturesApplied);
  useEffect(() => {
    const wasApplied = previousSignaturesAppliedRef.current;
    previousSignaturesAppliedRef.current = signaturesApplied;
    if (wasApplied || !signaturesApplied) return;
    
    savedHistoryRevisionRef.current = historyRevisionRef.current;
    hasAnnotationChangesRef.current = false;
    setHasUnsavedChanges(false);
  }, [signaturesApplied, setHasUnsavedChanges]);

  useEffect(() => {
    const historyApi = historyApiRef.current;
    if (!historyApi || !historyApi.subscribe) {
      return;
    }

    const updateHasChanges = (historyChanged: boolean) => {
      if (historyChanged) setAiRevision((revision) => revision + 1);
      const canUndo = historyApi.canUndo?.() ?? false;
      if (!canUndo && savedHistoryRevisionRef.current === 0) {
        historyRevisionRef.current = 0;
        hasAnnotationChangesRef.current = false;
        setHasUnsavedChanges(false);
        return;
      }
      if (!historyChanged) return;
      historyRevisionRef.current += 1;
      if (suppressHistoryDirtyRef.current) return;

      const annotationDirty =
        historyRevisionRef.current !== savedHistoryRevisionRef.current;
      hasAnnotationChangesRef.current = annotationDirty;
      if (annotationDirty) {
        setHasUnsavedChanges(true);
        return;
      }
      setHasUnsavedChanges(false);
    };

    let subscribing = true;
    const unsubscribe = historyApi.subscribe(() => {
      updateHasChanges(!subscribing);
    });
    subscribing = false;
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [historyApiRef.current, setHasUnsavedChanges]);

  useEffect(() => {
    if (previewFile) {
      return;
    }

    const checkForChanges = () => {
      
      const hasAnnotationChanges = hasAnnotationChangesRef.current;

      return hasAnnotationChanges;
    };

    registerUnsavedChangesChecker(checkForChanges);

    return () => {
      unregisterUnsavedChangesChecker();
    };
  }, [
    historyApiRef,
    previewFile,
    registerUnsavedChangesChecker,
    unregisterUnsavedChangesChecker,
  ]);

  const applyChanges = useCallback(async () => {
    if (applyChangesInFlightRef.current) {
      return applyChangesInFlightRef.current;
    }

    if (!currentFile || activeFileIds.length === 0) return;
    const applySignatures = applySignaturesRef.current;

    const saveChanges = async () => {
      console.log("[Viewer] Applying changes - exporting PDF with annotations");

      if (applySignatures) {
        await applySignatures();
        savedHistoryRevisionRef.current = historyRevisionRef.current;
        hasAnnotationChangesRef.current = false;
        setHasUnsavedChanges(false);

        return;
      }

      suppressHistoryDirtyRef.current = true;
      const exportRevision = historyRevisionRef.current;
      const arrayBuffer = await exportActions.saveAsCopy();
      if (!arrayBuffer) {
        throw new Error("Failed to export PDF");
      }

      const blob = new Blob([arrayBuffer], { type: "application/pdf" });
      const filename = currentFile.name || "document.pdf";
      const file = new File([blob], filename, { type: "application/pdf" });
      rememberPlainPdfExport(currentFile, file);

      const currentFileId = currentFileStableId;
      if (!currentFileId) throw new Error("Current file ID not found");

      const parentStub = selectors.getHVHFileStub(currentFileId);
      if (!parentStub) throw new Error("Parent stub not found");

      const { hvhFiles, stubs } = await createHVHFilesAndStubs(
        [file],
        parentStub,
        selectedTool ?? "annotate",
      );

      const savedFile = hvhFiles[0];
      if (savedFile) {
        skipReloadContentKeyRef.current = getFormFillFileId(savedFile);
      }

      const newFileId = stubs[0]?.id;
      if (newFileId) setActiveFileId(newFileId);

      await actions.consumeFiles([currentFileId], hvhFiles, stubs);

      savedHistoryRevisionRef.current = exportRevision;
      hasAnnotationChangesRef.current =
        historyRevisionRef.current !== exportRevision;
      suppressHistoryDirtyRef.current = false;
      setHasUnsavedChanges(hasAnnotationChangesRef.current);
    };

    const savePromise = saveChanges()
      .catch((error) => {
        suppressHistoryDirtyRef.current = false;
        console.error("Apply changes failed:", error);
        alert({
          title: t("viewer.saveChangesErrorTitle", "Could not save changes"),
          body:
            error instanceof Error && error.message
              ? error.message
              : t(
                  "viewer.saveChangesErrorBody",
                  "The document could not be saved. Try again.",
                ),
          alertType: "error",
        });
        throw error;
      })
      .finally(() => {
        applyChangesInFlightRef.current = null;
      });

    applyChangesInFlightRef.current = savePromise;
    return savePromise;
  }, [
    currentFile,
    activeFiles,
    exportActions,
    applySignaturesRef,
    actions,
    selectors,
    historyApiRef,
    setHasUnsavedChanges,
    rotationState.rotation,
    mustSignIn,
    t,
  ]);

  const layerApplyInProgressRef = useRef(false);
  const handleLayerApply = useCallback(
    async (modifiedBlob: Blob) => {
      if (layerApplyInProgressRef.current) return;
      if (!currentFile || activeFileIds.length === 0) return;

      layerApplyInProgressRef.current = true;
      try {
        await assertSignedPdfsEditable([currentFile], undefined, true);
        const filename = currentFile.name || "document.pdf";
        const file = new File([modifiedBlob], filename, {
          type: "application/pdf",
        });
        rememberPlainPdfExport(currentFile, file);

        const currentFileId = currentFileStableId;
        if (!currentFileId) throw new Error("Current file ID not found");

        const parentStub = selectors.getHVHFileStub(currentFileId);
        if (!parentStub) throw new Error("Parent stub not found");

        const { hvhFiles, stubs } = await createHVHFilesAndStubs(
          [file],
          parentStub,
          selectedTool ?? "annotate",
        );

        const newFileId = stubs[0]?.id;
        if (newFileId) setActiveFileId(newFileId);

        await actions.consumeFiles([currentFileId], hvhFiles, stubs);
      } catch (error) {
        console.error("[Viewer] Apply layer changes failed:", error);
      } finally {
        layerApplyInProgressRef.current = false;
      }
    },
    [
      currentFile,
      activeFiles,
      actions,
      selectors,
      activeFileIds.length,
      rotationState.rotation,
      mustSignIn,
      t,
    ],
  );

  const handleAiApplyPdfEdit = useCallback(
    async (
      modifiedBlob: Blob,
      onBeforeSwitch?: (handle: {
        newVersion: string;
        undo: () => Promise<void>;
      }) => void,
    ) => {
      if (!currentFile || activeFileIds.length === 0) return null;
      const prevFile = currentFile;
      const prevFileId = currentFileStableId;
      if (!prevFileId) return null;
      const parentStub = selectors.getHVHFileStub(prevFileId);
      if (!parentStub) return null;

      await assertSignedPdfsEditable([prevFile], undefined, true);
      const filename = prevFile.name || "document.pdf";
      const nextFile = new File([modifiedBlob], filename, {
        type: "application/pdf",
      });
      rememberPlainPdfExport(prevFile, nextFile);

      const { hvhFiles, stubs } = await createHVHFilesAndStubs(
        [nextFile],
        parentStub,
        selectedTool ?? "annotate",
      );
      const newFileId = stubs[0]?.id;
      const newHvhFile = hvhFiles[0];
      if (!newFileId || !newHvhFile) return null;

      const newVersion = getFormFillFileId(newHvhFile) ?? newFileId;
      const handle = {
        newVersion,
        undo: async () => {
          await actions.undoConsumeFiles([prevFile], [parentStub], [newFileId]);
          setActiveFileId(prevFileId);
        },
      };

      onBeforeSwitch?.(handle);
      await actions.consumeFiles([prevFileId], hvhFiles, stubs);
      setActiveFileId(newFileId);

      return handle;
    },
    [
      currentFile,
      currentFileStableId,
      activeFileIds.length,
      selectors,
      selectedTool,
      setActiveFileId,
      actions,
    ],
  );

  useEffect(() => {
    if (previewFile) return;

    registerNavigationWarningHandlers({
      onApplyAndContinue: async () => {
        await applyChanges();
      },
      onDiscardAndContinue: async () => {
        const historyApi = historyApiRef.current;
        if (historyApi?.canUndo) {
          while (historyApi.canUndo()) {
            historyApi.undo?.();
          }
        }
        hasAnnotationChangesRef.current = false;
        historyRevisionRef.current = 0;
        savedHistoryRevisionRef.current = 0;
      },
    });
    return () => unregisterNavigationWarningHandlers();
  }, [
    previewFile,
    applyChanges,
    registerNavigationWarningHandlers,
    unregisterNavigationWarningHandlers,
  ]);

  const shouldSkipBytes = useCallback((stableKey: string) => {
    const skipKey = skipReloadContentKeyRef.current;
    if (skipKey && skipKey === stableKey) {
      skipReloadContentKeyRef.current = null;
      return true;
    }
    return false;
  }, []);

  const previousDocumentRef = useRef<{
    root: string | null;
    content: string | null;
    encrypted: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    const root = currentFileRootId ?? null;
    const content = currentFileId;
    const encrypted = isCurrentFileEncrypted;
    const previous = previousDocumentRef.current;
    previousDocumentRef.current = { root, content, encrypted };

    if (!previous || !root || !content) return;
    if (previous.encrypted || encrypted) return;
    if (previous.root !== root || previous.content === content) return;

    if (skipReloadContentKeyRef.current === content) return;

    const keepTargets = documentSwappedRef.current;
    const page = getScrollState().currentPage || lastKnownScrollPageRef.current;
    if (page > 0) {

      queueScrollRestore(page, true);
    }

    if (!keepTargets || pendingRotationRestoreRef.current === null) {
      pendingRotationRestoreRef.current = getRotationState().rotation ?? 0;
    }

    if (!keepTargets || pendingZoomRestoreRef.current === null) {
      const zoom = getZoomState();
      
      const level =
        zoom.level === ZoomMode.Automatic &&
        typeof zoom.currentZoom === "number"
          ? zoom.currentZoom
          : (zoom.level ?? zoom.currentZoom);
      if (level !== undefined && level !== null) {
        pendingZoomRestoreRef.current = level;
        zoomRestorePendingRef.current = true;
      }
    }

    if (!keepTargets || pendingSpreadRestoreRef.current === null) {
      pendingSpreadRestoreRef.current = getSpreadState().spreadMode ?? null;
    }

    armRestoreCap();
    setRestoreTick((tick) => tick + 1);
  }, [
    currentFileRootId,
    currentFileId,
    isCurrentFileEncrypted,
    getScrollState,
    getRotationState,
    getZoomState,
    getSpreadState,
    queueScrollRestore,
    armRestoreCap,
    zoomRestorePendingRef,
  ]);
  const replacementPagesMounted = useCallback(() => {
    const pending = pendingScrollPositionRef.current;
    if (!pending?.expectSwap) return true;
    return resolvePendingScrollPage() !== null;
  }, [resolvePendingScrollPage]);

  useEffect(() => {
    if (pendingScrollRestoreRef.current === null) return;

    const pageToRestore = pendingScrollRestoreRef.current;

    const deadline = performance.now() + 30_000;

    let cancelled = false;

    const retry = () => {
      if (cancelled) return;
      scrollRestoreAttemptsRef.current++;
      requestAnimationFrame(attemptScroll);
    };

    const finish = () => {
      if (cancelled) return;
      finishScrollRestore();
    };

    const attemptScroll = () => {
      if (cancelled) return;
      const currentState = getScrollState();
      const targetPage = Math.min(pageToRestore, currentState.totalPages);
      
      if (
        pendingScrollPositionRef.current ||
        pendingScrollRestoreRef.current === null
      ) {
        return;
      }

      if (currentState.totalPages > 0 && targetPage > 0) {
        scrollActions.scrollToPage(targetPage, "instant");

        setTimeout(() => {
          if (cancelled) return;
          const afterState = getScrollState();
          if (afterState.currentPage === targetPage) {
            finish();
          } else if (performance.now() < deadline) {
            retry();
          } else {
            finish();
          }
        }, 50);
      } else if (performance.now() < deadline) {
        retry();
      } else {
        finish();
      }
    };

    const timer = setTimeout(attemptScroll, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    restoreTick,
    scrollState.totalPages,
    scrollActions,
    getScrollState,
    finishScrollRestore,
  ]);

  const handleDocumentSwapped = useCallback((documentId: string) => {
    documentSwappedRef.current = true;
    replacementLayoutReadyRef.current = false;
    replacementTotalPagesRef.current = 0;
    pluginScrollsRef.current = 0;
    const zoom = pendingZoomRestoreRef.current;
    const spread = pendingSpreadRestoreRef.current;
    const rotation = pendingRotationRestoreRef.current;
    const pending = pendingScrollPositionRef.current;
    const page = pending?.expectSwap ? pending.page : null;
    setRestoreRequest(
      zoom === null && spread === null && rotation === null && page === null
        ? null
        : { documentId, zoom, spread, rotation, page },
    );
    setRestoreTick((tick) => tick + 1);
  }, []);
  const handleDocumentSwapFailed = useCallback(() => {
    abandonRestore();
  }, [abandonRestore]);

  const maybeFinishRestore = useCallback(() => {
    if (
      pendingZoomRestoreRef.current !== null ||
      pendingSpreadRestoreRef.current !== null ||
      pendingRotationRestoreRef.current !== null
    ) {
      return;
    }
    if (pluginScrollsRef.current > 0) return;
    const pending = pendingScrollPositionRef.current;
    if (pending?.expectSwap) {
      if (!documentSwappedRef.current) return;
      if (!replacementLayoutReadyRef.current) return;
      if (!pendingScrollSwappedRef.current) return;
    }
    completeRestore();
  }, [completeRestore]);

  const handleRestoreEvent = useCallback(
    (event: DocumentRestoreEvent) => {
      switch (event.type) {
        case "zoom":
          pendingZoomRestoreRef.current = null;
          settleZoomRestore();
          break;
        case "spread":
          pendingSpreadRestoreRef.current = null;
          break;
        case "rotation":
          pendingRotationRestoreRef.current = null;
          break;
        case "layout-ready":
          replacementLayoutReadyRef.current = true;
          replacementTotalPagesRef.current = event.totalPages;
          break;
        case "layout-change":
          break;
        case "scroll-request": {
          
          if (!pendingScrollPositionRef.current) return;
          pluginScrollsRef.current += 1;
          const correct = (retry: boolean) => {
            const scroller = pendingScrollPositionRef.current?.scroller;
            const landed =
              !scroller || Math.abs(scroller.scrollTop - event.top) <= 1;
            if (!landed && retry) {
              requestAnimationFrame(() => correct(false));
              return;
            }
            pluginScrollsRef.current = Math.max(
              0,
              pluginScrollsRef.current - 1,
            );
            applyPendingScrollPosition();
            maybeFinishRestore();
          };
          queueMicrotask(() => requestAnimationFrame(() => correct(true)));
          return;
        }
      }
      applyPendingScrollPosition();
      maybeFinishRestore();
    },
    [settleZoomRestore, applyPendingScrollPosition, maybeFinishRestore],
  );

  useLayoutEffect(() => {
    if (!restorePending) return;
    if (pendingScrollRestoreRef.current === null) return;
    if (!pendingScrollPositionRef.current) return;
    if (!documentSwappedRef.current) return;
    if (pendingScrollSwappedRef.current) return;
    applyPendingScrollPosition();
  });

  const handleViewerPageLayout = useCallback(() => {
    if (pendingScrollRestoreRef.current === null) return;
    if (!pendingScrollPositionRef.current) return;
    if (!replacementPagesMounted()) return;
    applyPendingScrollPosition();
    maybeFinishRestore();
  }, [applyPendingScrollPosition, maybeFinishRestore, replacementPagesMounted]);

  useEffect(() => abandonRestore, [abandonRestore]);
  
  useEffect(() => {
    if (pendingScrollRestoreRef.current === null) return;

    const pageToRestore = pendingScrollRestoreRef.current;
    const maxAttempts = 10;
    const attemptInterval = 100; 

    const attemptScroll = () => {
      const currentState = getScrollState();
      const targetPage = Math.min(pageToRestore, currentState.totalPages);

      if (
        pendingScrollPositionRef.current ||
        pendingScrollRestoreRef.current === null
      ) {
        return;
      }

      if (currentState.totalPages > 0 && targetPage > 0) {
        scrollActions.scrollToPage(targetPage, "instant");

        setTimeout(() => {
          const afterState = getScrollState();
          if (
            afterState.currentPage === targetPage ||
            scrollRestoreAttemptsRef.current >= maxAttempts
          ) {
            
            pendingScrollRestoreRef.current = null;
            scrollRestoreAttemptsRef.current = 0;
          } else {
            
            scrollRestoreAttemptsRef.current++;
            if (scrollRestoreAttemptsRef.current < maxAttempts) {
              setTimeout(attemptScroll, attemptInterval);
            } else {
              
              pendingScrollRestoreRef.current = null;
              scrollRestoreAttemptsRef.current = 0;
            }
          }
        }, 100);
      } else if (scrollRestoreAttemptsRef.current < maxAttempts) {
        
        scrollRestoreAttemptsRef.current++;
        setTimeout(attemptScroll, attemptInterval);
      } else {
        
        pendingScrollRestoreRef.current = null;
        scrollRestoreAttemptsRef.current = 0;
      }
    };

    const timer = setTimeout(attemptScroll, 200);
    return () => clearTimeout(timer);
  }, [restoreTick, scrollState.totalPages, scrollActions, getScrollState]);

  useEffect(() => {
    setApplyChanges(applyChanges);
    return () => {
      setApplyChanges(null);
    };
  }, [applyChanges, setApplyChanges]);

  const rulerOverlayRef = useRef<RulerOverlayHandle | null>(null);

  const {
    isRulerActive,
    setIsRulerActive,
    pageMeasureScales,
    customScale,
    handleSetCustomScale,
    isScaleCalibrationActive,
    scaleCalibrationMeasurement,
    startScaleCalibration,
    cancelScaleCalibration,
    handleScaleCalibrationMeasurement,
    applyScaleCalibration,
  } = useMeasurementManager({
    currentFile,
    effectiveFile,
    rulerOverlayRef,
  });

  useViewerWorkbenchBarButtons(
    isRulerActive,
    setIsRulerActive,
    customScale,
    handleSetCustomScale,
    isScaleCalibrationActive,
    startScaleCalibration,
    cancelScaleCalibration,
    currentFile,
  );

  const sidebarWidthRem = 15;
  const aiDrawerWidthRem = 28;
  const isAiChatPanelVisible =
    isAiChatOpen &&
    currentFile instanceof File &&
    Boolean(currentFileId && effectiveFile);
  const totalLeftMargin = isBookmarkSidebarVisible ? sidebarWidthRem : 0;
  const totalRightMargin =
    (isThumbnailSidebarVisible ? sidebarWidthRem : 0) +
    (isAttachmentSidebarVisible ? sidebarWidthRem : 0) +
    (isLayerSidebarVisible ? sidebarWidthRem : 0);
  const effectiveRightMargin = isAiChatPanelVisible
    ? Math.max(totalRightMargin, aiDrawerWidthRem)
    : totalRightMargin;

  return (
    <Box
      ref={viewerRef}
      onMouseEnter={() => setIsViewerHovered(true)}
      onMouseLeave={() => setIsViewerHovered(false)}
      style={{
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        contain: "layout style paint",
        pointerEvents: isApplyingSignatures ? "none" : undefined,
      }}
    >
      {/* Close Button - Only show in preview mode */}
      {onClose && previewFile && (
        <ActionIcon
          variant="secondary"
          size="lg"
          aria-label={t("common.close", "Close")}
          style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            zIndex: 1000,
          }}
          onClick={onClose}
        >
          <Icon name="x" />
        </ActionIcon>
      )}

      {!effectiveFile ? (
        <Center style={{ flex: 1 }}>
          <Text c="var(--color-red-dark)">
            {t(
              "viewer.error.noFileProvided",
              "Error: No file provided to viewer",
            )}
          </Text>
        </Center>
      ) : isCurrentFileLocked ? (
        <Center style={{ flex: 1 }}>
          <Stack align="center" gap="md">
            <Icon name="lock" size={48} style={{ opacity: 0.5 }} />
            <Text fw={500}>
              {t(
                "encryptedPdfUnlock.viewerLocked",
                "This PDF is password-protected",
              )}
            </Text>
            <Button
              onClick={() => {
                if (currentFile && isHVHFile(currentFile)) {
                  actions.openEncryptedUnlockPrompt(currentFile.fileId);
                }
              }}
            >
              {t("encryptedPdfUnlock.viewerUnlock", "Unlock")}
            </Button>
          </Stack>
        </Center>
      ) : (
        <>
          {currentFile && isHVHFile(currentFile) && (
            <PdfProtectionStatus key={currentFile.fileId} file={currentFile} />
          )}
          {/* EmbedPDF Viewer */}
          <Box
            ref={pdfContainerRef}
            style={{
              position: "relative",
              flex: 1,
              overflow: "hidden",
              minHeight: 0,
              minWidth: 0,
              marginLeft: `${totalLeftMargin}rem`,
              marginRight: `${effectiveRightMargin}rem`,
              transition: "margin-left 0.3s ease, margin-right 0.3s ease",
            }}
          >
            <LocalEmbedPDF
              key={currentFileRootId || "no-file"}
              shouldSkipBytes={shouldSkipBytes}
              onPageLayout={handleViewerPageLayout}
              onDocumentSwapped={handleDocumentSwapped}
              onDocumentSwapFailed={handleDocumentSwapFailed}
              onDocumentReady={documentReady}
              onDocumentLoadFailed={documentFailed}
              onPasswordRequired={onPasswordRequired}
              restorePending={restorePending}
              restoreRequest={restoreRequest}
              onRestoreEvent={handleRestoreEvent}
              pdfRenderMode={pdfRenderMode}
              file={effectiveFile.file}
              url={effectiveFile.url}
              fileName={
                previewFile
                  ? previewFile.name
                  : currentFile && isHVHFile(currentFile)
                    ? currentFile.name
                    : effectiveFile?.file instanceof File
                      ? effectiveFile.file.name
                      : undefined
              }
              enableAnnotations={
                shouldEnableAnnotations && !pdfEditingLocked(pdfAccess)
              }
              isSignMode={selectedTool === "sign"}
              showBakedAnnotations={isAnnotationsVisible}
              signatureApiRef={signatureApiRef}
              annotationApiRef={annotationApiRef}
              historyApiRef={historyApiRef}
              fileId={currentFileId}
              onSignatureAdded={() => {
                // Handle signature added - for debugging, enable console logs as needed
                // Future: Handle signature completion
              }}
              signaturePreviews={signaturePreviews}
              readOnlySignaturePreviews={readOnlySignaturePreviews}
              signaturePreviewsReadOnly={signaturePreviewsReadOnly}
              signaturePlacementMode={signaturePlacementMode}
              signaturePlacementData={signaturePlacementData}
              signaturePlacementType={signaturePlacementType}
              onSignaturePreviewsChange={onSignaturePreviewsChange}
              signatureOverlayApiRef={signatureOverlayApiRef}
            />
            <StampPlacementOverlay
              containerRef={pdfContainerRef}
              isActive={isPlacementOverlayActive}
              signatureConfig={signatureConfig}
              signatureLineZoom={signatureLineZoom}
            />
            <RulerOverlay
              ref={rulerOverlayRef}
              containerRef={pdfContainerRef}
              isActive={isRulerActive}
              pageMeasureScales={pageMeasureScales}
              customScale={customScale}
              isCalibrationActive={isScaleCalibrationActive}
              onCalibrationMeasure={handleScaleCalibrationMeasurement}
            />
          </Box>
          <ScaleCalibrationDialog
            opened={!!scaleCalibrationMeasurement}
            measurement={scaleCalibrationMeasurement}
            defaultUnit={customScale?.unit ?? "m"}
            onApplyScale={applyScaleCalibration}
            onClose={cancelScaleCalibration}
          />
        </>
      )}

      {currentFile instanceof File && currentFileId && effectiveFile && (
        <PdfAiAssistant
          file={currentFile}
          version={currentFileId}
          revision={aiRevision}
          rightOffset={totalRightMargin}
          isLocked={isCurrentFileLocked}
          onOpenChange={setIsAiChatOpen}
          onApplyPdfEdit={handleAiApplyPdfEdit}
        />
      )}

      {/* Bottom Toolbar Overlay */}
      {effectiveFile && (
        <div
          className="pdf-viewer-toolbar-dock"
          style={{
            position: "fixed",

            bottom: "0.5rem",
            left: `${totalLeftMargin}rem`,
            right: `${effectiveRightMargin}rem`,
            transition: "left 0.3s ease, right 0.3s ease",
            zIndex: 50,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            background: "transparent",
          }}
        >
          <div style={{ pointerEvents: "auto" }}>
            <PdfViewerToolbar
              currentPage={scrollState.currentPage}
              totalPages={scrollState.totalPages}
            />
          </div>
        </div>
      )}

      {/* Thumbnail Sidebar */}
      <ThumbnailSidebar
        visible={isThumbnailSidebarVisible}
        onToggle={toggleThumbnailSidebar}
        activeFileId={activeFileId}
      />
      <BookmarkSidebar
        visible={isBookmarkSidebarVisible}
        thumbnailVisible={isThumbnailSidebarVisible}
        documentCacheKey={bookmarkCacheKey}
        preloadCacheKeys={allBookmarkCacheKeys}
      />
      {!portfolioPinned && (
        <AttachmentSidebar
          visible={isAttachmentSidebarVisible}
          thumbnailVisible={isThumbnailSidebarVisible}
          bookmarkVisible={isBookmarkSidebarVisible}
          documentCacheKey={bookmarkCacheKey}
          preloadCacheKeys={allBookmarkCacheKeys}
        />
      )}
      <LayerSidebar
        visible={isLayerSidebarVisible}
        rightOffset={
          (isThumbnailSidebarVisible ? sidebarWidthRem : 0) +
          (isAttachmentSidebarVisible ? sidebarWidthRem : 0)
        }
        file={effectiveFile?.file ?? null}
        documentCacheKey={bookmarkCacheKey}
        onApplyLayers={handleLayerApply}
        onLayersDetected={setHasLayers}
        readOnly={pdfEditingLocked(pdfAccess)}
      />
    </Box>
  );
};

const EmbedPdfViewer = (props: EmbedPdfViewerProps) => {
  if (props.previewFile) {
    return (
      <PdfPreviewUnlockGate file={props.previewFile} onClose={props.onClose}>
        {(onPasswordRequired) => (
          <EmbedPdfViewerContent
            {...props}
            onPasswordRequired={onPasswordRequired}
          />
        )}
      </PdfPreviewUnlockGate>
    );
  }
  return <EmbedPdfViewerContent {...props} />;
};

export default EmbedPdfViewer;
