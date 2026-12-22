import React, {
  useState,
  useMemo,
  useEffect,
  useLayoutEffect,
  ReactNode,
  useRef,
  useCallback,
} from "react";
import { useNavigation } from "@editor/contexts/NavigationContext";
import {
  useFileIndex,
  useFileSelector,
  useFileSelectors,
} from "@editor/contexts/FileContext";
import { isHVHFile } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";
import { enforceExportPolicies } from "@editor/services/policyExport";
import { useTranslation } from "react-i18next";
import { alert } from "@editor/components/toast";
import {
  preferencesService,
  type PdfRenderMode,
} from "@editor/services/preferencesService";
import {
  createViewerActions,
  type PrintActions,
} from "@editor/contexts/viewer/viewerActions";
import {
  BridgeRef,
  BridgeApiMap,
  BridgeStateMap,
  BridgeKey,
  ViewerBridgeRegistry,
  createBridgeRegistry,
  registerBridge as setBridgeRef,
  ScrollState,
  ZoomState,
  PanState,
  SelectionState,
  SpreadState,
  RotationState,
  SearchState,
  ExportState,
  BookmarkState,
  AttachmentState,
  DocumentPermissionsState,
  PdfPermissionFlag,
} from "@editor/contexts/viewer/viewerBridges";
import {
  ViewerContext,
  type ViewerContextType,
} from "@editor/contexts/viewer/viewerContext";
import type { SpreadMode } from "@embedpdf/plugin-spread/react";

const SPREAD_NONE = "none" satisfies `${SpreadMode}` as SpreadMode;

export {
  ViewerContext,
  useViewer,
} from "@editor/contexts/viewer/viewerContext";
export type { ViewerContextType } from "@editor/contexts/viewer/viewerContext";

function useImmediateNotifier<Args extends unknown[]>() {
  const callbacksRef = useRef(new Set<(...args: Args) => void>());

  const register = useCallback((callback: (...args: Args) => void) => {
    callbacksRef.current.add(callback);
    return () => {
      callbacksRef.current.delete(callback);
    };
  }, []);

  const trigger = useCallback((...args: Args) => {
    callbacksRef.current.forEach((cb) => {
      try {
        cb(...args);
      } catch (error) {
        console.error("Immediate callback error:", error);
      }
    });
  }, []);

  return { register, trigger };
}

interface ViewerProviderProps {
  children: ReactNode;
}

export const ViewerProvider: React.FC<ViewerProviderProps> = ({ children }) => {
  const { t } = useTranslation();
  
  const [isThumbnailSidebarVisible, setIsThumbnailSidebarVisible] =
    useState(false);
  const [isBookmarkSidebarVisible, setIsBookmarkSidebarVisible] =
    useState(false);
  const [isAttachmentSidebarVisible, setIsAttachmentSidebarVisible] =
    useState(false);
  const [isLayerSidebarVisible, setIsLayerSidebarVisible] = useState(false);
  const [hasLayers, setHasLayers] = useState(false);
  const [isSearchInterfaceVisible, setSearchInterfaceVisible] = useState(false);
  const [isAnnotationsVisible, setIsAnnotationsVisible] = useState(true);
  const [isAnnotationMode, setIsAnnotationModeState] = useState(false);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);

  const selectors = useFileSelectors();
  const selectorsRef = useRef(selectors);
  const tRef = useRef(t);
  const activeFileIdRef = useRef(activeFileId);

  useLayoutEffect(() => {
    selectorsRef.current = selectors;
    tRef.current = t;
    activeFileIdRef.current = activeFileId;
  }, [selectors, t, activeFileId]);
  const fileIds = useFileSelector((s) => s.files.ids);

  useEffect(() => {
    if (!activeFileId) return;
    const stillInWorkbench = fileIds.some(
      (id) => (id as string) === activeFileId,
    );
    if (!stillInWorkbench) setActiveFileId(null);
  }, [activeFileId, fileIds]);

  const activeFileIndex = useFileIndex(activeFileId);
  const setActiveFileIndex = useCallback((index: number) => {
    const files = selectorsRef.current.getFiles();
    const file = files[index];
    if (file && isHVHFile(file)) setActiveFileId(file.fileId);
  }, []);
  const [pdfRenderMode, setPdfRenderModeState] = useState<PdfRenderMode>(() =>
    preferencesService.getPreference("pdfRenderMode"),
  );

  useNavigation();

  const bridgeRefs = useRef<ViewerBridgeRegistry>(createBridgeRegistry());

  const applyChangesRef = useRef<(() => Promise<void>) | null>(null);

  const setApplyChanges = useCallback((fn: (() => Promise<void>) | null) => {
    applyChangesRef.current = fn;
  }, []);

  const applyChanges = useCallback(async () => {
    if (applyChangesRef.current) {
      await applyChangesRef.current();
    }
  }, []);

  const {
    register: registerImmediateZoomUpdate,
    trigger: triggerImmediateZoomInternal,
  } = useImmediateNotifier<[number]>();
  const {
    register: registerImmediateScrollUpdate,
    trigger: triggerImmediateScrollInternal,
  } = useImmediateNotifier<[number, number]>();
  const {
    register: registerImmediateSpreadUpdate,
    trigger: triggerImmediateSpreadInternal,
  } = useImmediateNotifier<[SpreadMode]>();
  const {
    register: registerImmediatePanUpdate,
    trigger: triggerImmediatePanInternal,
  } = useImmediateNotifier<[boolean]>();
  const {
    register: registerImmediateRotationUpdate,
    trigger: triggerImmediateRotationInternal,
  } = useImmediateNotifier<[number]>();

  const triggerImmediateZoomUpdate = useCallback(
    (percent: number) => {
      triggerImmediateZoomInternal(percent);
    },
    [triggerImmediateZoomInternal],
  );

  const triggerImmediateScrollUpdate = useCallback(
    (currentPage: number, totalPages: number) => {
      triggerImmediateScrollInternal(currentPage, totalPages);
    },
    [triggerImmediateScrollInternal],
  );

  const triggerImmediateSpreadUpdate = useCallback(
    (mode: SpreadMode) => {
      triggerImmediateSpreadInternal(mode);
    },
    [triggerImmediateSpreadInternal],
  );

  const triggerImmediatePanUpdate = useCallback(
    (isPanning: boolean) => {
      triggerImmediatePanInternal(isPanning);
    },
    [triggerImmediatePanInternal],
  );

  const triggerImmediateRotationUpdate = useCallback(
    (rotation: number) => {
      triggerImmediateRotationInternal(rotation);
    },
    [triggerImmediateRotationInternal],
  );

  const registerBridge = useCallback(
    <K extends BridgeKey>(
      type: K,
      ref: BridgeRef<BridgeStateMap[K], BridgeApiMap[K]> | null,
    ) => {
      setBridgeRef(bridgeRefs.current, type, ref);
    },
    [],
  );

  const toggleThumbnailSidebar = useCallback(() => {
    setIsThumbnailSidebarVisible((prev) => !prev);
  }, []);

  const toggleBookmarkSidebar = useCallback(() => {
    setIsBookmarkSidebarVisible((prev) => !prev);
  }, []);

  const toggleAttachmentSidebar = useCallback(() => {
    setIsAttachmentSidebarVisible((prev) => !prev);
  }, []);

  const toggleLayerSidebar = useCallback(() => {
    setIsLayerSidebarVisible((prev) => !prev);
  }, []);

  const searchInterfaceActions = useMemo(
    () => ({
      open: () => setSearchInterfaceVisible(true),
      close: () => setSearchInterfaceVisible(false),
      toggle: () => setSearchInterfaceVisible((prev) => !prev),
    }),
    [],
  );

  const toggleAnnotationsVisibility = useCallback(() => {
    setIsAnnotationsVisible((prev) => !prev);
  }, []);

  const setAnnotationMode = useCallback((enabled: boolean) => {
    setIsAnnotationModeState(enabled);
  }, []);

  const cyclePdfRenderMode = useCallback(() => {
    setPdfRenderModeState((prev) => {
      const next: PdfRenderMode =
        prev === "normal" ? "dark" : prev === "dark" ? "sepia" : "normal";
      preferencesService.setPreference("pdfRenderMode", next);
      return next;
    });
  }, []);

  const getScrollState = useCallback((): ScrollState => {
    return (
      bridgeRefs.current.scroll?.state || { currentPage: 1, totalPages: 0 }
    );
  }, []);

  const getZoomState = useCallback((): ZoomState => {
    return (
      bridgeRefs.current.zoom?.state || { currentZoom: 1.4, zoomPercent: 140 }
    );
  }, []);

  const getPanState = useCallback((): PanState => {
    return bridgeRefs.current.pan?.state || { isPanning: false };
  }, []);

  const getSelectionState = useCallback((): SelectionState => {
    return bridgeRefs.current.selection?.state || { hasSelection: false };
  }, []);

  const getSpreadState = useCallback((): SpreadState => {
    return (
      bridgeRefs.current.spread?.state || {
        spreadMode: SPREAD_NONE,
      }
    );
  }, []);

  const getRotationState = useCallback((): RotationState => {
    return bridgeRefs.current.rotation?.state || { rotation: 0 };
  }, []);

  const getSearchState = useCallback((): SearchState => {
    return (
      bridgeRefs.current.search?.state || { results: null, activeIndex: 0 }
    );
  }, []);

  const getThumbnailAPI = useCallback(() => {
    return bridgeRefs.current.thumbnail?.api || null;
  }, []);

  const getExportState = useCallback((): ExportState => {
    return bridgeRefs.current.export?.state || { canExport: false };
  }, []);

  const getBookmarkState = useCallback((): BookmarkState => {
    return (
      bridgeRefs.current.bookmark?.state || {
        bookmarks: null,
        isLoading: false,
        error: null,
      }
    );
  }, []);

  const hasBookmarkSupport = useCallback(
    () => Boolean(bridgeRefs.current.bookmark),
    [],
  );

  const getAttachmentState = useCallback((): AttachmentState => {
    return (
      bridgeRefs.current.attachment?.state || {
        attachments: null,
        isLoading: false,
        error: null,
      }
    );
  }, []);

  const hasAttachmentSupport = useCallback(
    () => Boolean(bridgeRefs.current.attachment),
    [],
  );

  const getDocumentPermissions = useCallback((): DocumentPermissionsState => {
    return (
      bridgeRefs.current.permissions?.state || {
        isEncrypted: false,
        isOwnerUnlocked: false,
        permissions: 0,
        canPrint: false,
        canModifyContents: false,
        canCopyContents: false,
        canModifyAnnotations: false,
        canFillForms: false,
        canExtractForAccessibility: true,
        canAssembleDocument: false,
        canPrintHighQuality: false,
      }
    );
  }, []);

  const hasPermission = useCallback((flag: PdfPermissionFlag): boolean => {
    const api = bridgeRefs.current.permissions?.api;
    if (api?.hasPermission) {
      return api.hasPermission(flag);
    }
    return false;
  }, []);

  const actionsBundle = useMemo(
    () =>
      createViewerActions({
        registry: bridgeRefs,
        getScrollState,
        getZoomState,
        triggerImmediateZoomUpdate,
      }),
    [getScrollState, getZoomState, triggerImmediateZoomUpdate],
  );

  const printWithPolicy = useCallback(async () => {

    const currentActiveFileId = activeFileIdRef.current;
    const file = currentActiveFileId
      ? selectorsRef.current.getFiles([currentActiveFileId as FileId])[0]
      : undefined;
    if (!currentActiveFileId || !file) {
      actionsBundle.printActions.print();
      return;
    }
    const [enforced] = await enforceExportPolicies(
      [file],
      [currentActiveFileId],
      "print",
    );

    if (!enforced || enforced === file) {
      actionsBundle.printActions.print();
      return;
    }
    alert({
      alertType: "warning",
      title: tRef.current("policies.enforcement.printPolicyAppliedTitle"),
      body: tRef.current("policies.enforcement.printPolicyAppliedBody"),
    });
  }, [actionsBundle.printActions]);

  const enforcedPrintActions = useMemo<PrintActions>(
    () => ({ print: printWithPolicy }),
    [printWithPolicy],
  );

  const zoomRestorePendingRef = useRef(false);
  const [zoomRestoreSettledTick, setZoomRestoreSettledTick] = useState(0);
  const notifyZoomRestoreSettled = useCallback(() => {
    setZoomRestoreSettledTick((tick) => tick + 1);
  }, []);

  const value = useMemo<ViewerContextType>(
    () => ({
      
      isThumbnailSidebarVisible,
      toggleThumbnailSidebar,
      isBookmarkSidebarVisible,
      toggleBookmarkSidebar,
      isAttachmentSidebarVisible,
      toggleAttachmentSidebar,
      isLayerSidebarVisible,
      toggleLayerSidebar,
      hasLayers,
      setHasLayers,

      isSearchInterfaceVisible,
      searchInterfaceActions,

      isAnnotationsVisible,
      toggleAnnotationsVisibility,
      isAnnotationMode,
      setAnnotationMode,

      activeFileId,
      setActiveFileId,
      activeFileIndex,
      setActiveFileIndex,

      getScrollState,
      getZoomState,
      getPanState,
      getSelectionState,
      getSpreadState,
      getRotationState,
      getSearchState,
      getThumbnailAPI,
      getExportState,
      getBookmarkState,
      hasBookmarkSupport,
      getAttachmentState,
      hasAttachmentSupport,
      getDocumentPermissions,
      hasPermission,

      registerImmediateZoomUpdate,
      registerImmediateScrollUpdate,
      registerImmediateSpreadUpdate,
      registerImmediatePanUpdate,
      registerImmediateRotationUpdate,
      triggerImmediateScrollUpdate,
      triggerImmediateZoomUpdate,
      triggerImmediateSpreadUpdate,
      zoomRestorePendingRef,
      zoomRestoreSettledTick,
      notifyZoomRestoreSettled,
      triggerImmediatePanUpdate,
      triggerImmediateRotationUpdate,

      scrollActions: actionsBundle.scrollActions,
      zoomActions: actionsBundle.zoomActions,
      panActions: actionsBundle.panActions,
      selectionActions: actionsBundle.selectionActions,
      spreadActions: actionsBundle.spreadActions,
      rotationActions: actionsBundle.rotationActions,
      searchActions: actionsBundle.searchActions,
      exportActions: actionsBundle.exportActions,
      bookmarkActions: actionsBundle.bookmarkActions,
      attachmentActions: actionsBundle.attachmentActions,
      printActions: enforcedPrintActions,

      registerBridge,

      applyChanges,
      setApplyChanges,

      pdfRenderMode,
      cyclePdfRenderMode,
    }),
    [
      isThumbnailSidebarVisible,
      toggleThumbnailSidebar,
      isBookmarkSidebarVisible,
      toggleBookmarkSidebar,
      isAttachmentSidebarVisible,
      toggleAttachmentSidebar,
      isLayerSidebarVisible,
      toggleLayerSidebar,
      hasLayers,
      isSearchInterfaceVisible,
      searchInterfaceActions,
      isAnnotationsVisible,
      toggleAnnotationsVisibility,
      isAnnotationMode,
      setAnnotationMode,
      activeFileId,
      activeFileIndex,
      setActiveFileIndex,
      getScrollState,
      getZoomState,
      getPanState,
      getSelectionState,
      getSpreadState,
      getRotationState,
      getSearchState,
      getThumbnailAPI,
      getExportState,
      getBookmarkState,
      hasBookmarkSupport,
      getAttachmentState,
      hasAttachmentSupport,
      getDocumentPermissions,
      hasPermission,
      registerImmediateZoomUpdate,
      registerImmediateScrollUpdate,
      registerImmediateSpreadUpdate,
      registerImmediatePanUpdate,
      registerImmediateRotationUpdate,
      triggerImmediateScrollUpdate,
      triggerImmediateZoomUpdate,
      triggerImmediateSpreadUpdate,
      zoomRestoreSettledTick,
      notifyZoomRestoreSettled,
      triggerImmediatePanUpdate,
      triggerImmediateRotationUpdate,
      actionsBundle,
      enforcedPrintActions,
      registerBridge,
      applyChanges,
      setApplyChanges,
      pdfRenderMode,
      cyclePdfRenderMode,
    ],
  );

  return (
    <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>
  );
};
