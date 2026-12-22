import { createContext, useContext, type MutableRefObject } from "react";
import type { PdfRenderMode } from "@editor/services/preferencesService";
import type {
  ScrollActions,
  ZoomActions,
  PanActions,
  SelectionActions,
  SpreadActions,
  RotationActions,
  SearchActions,
  ExportActions,
  BookmarkActions,
  AttachmentActions,
  PrintActions,
} from "@editor/contexts/viewer/viewerActions";
import type {
  BridgeRef,
  BridgeApiMap,
  BridgeStateMap,
  BridgeKey,
  ScrollState,
  ZoomState,
  PanState,
  SelectionState,
  SpreadState,
  RotationState,
  SearchState,
  ExportState,
  ThumbnailAPIWrapper,
  BookmarkState,
  AttachmentState,
  DocumentPermissionsState,
  PdfPermissionFlag,
} from "@editor/contexts/viewer/viewerBridges";
import type { SpreadMode } from "@embedpdf/plugin-spread/react";

export interface ViewerContextType {
  isThumbnailSidebarVisible: boolean;
  toggleThumbnailSidebar: () => void;
  isBookmarkSidebarVisible: boolean;
  toggleBookmarkSidebar: () => void;
  isAttachmentSidebarVisible: boolean;
  toggleAttachmentSidebar: () => void;
  isLayerSidebarVisible: boolean;
  toggleLayerSidebar: () => void;
  hasLayers: boolean;
  setHasLayers: (value: boolean) => void;

  isSearchInterfaceVisible: boolean;
  searchInterfaceActions: {
    open: () => void;
    close: () => void;
    toggle: () => void;
  };

  isAnnotationsVisible: boolean;
  toggleAnnotationsVisibility: () => void;

  isAnnotationMode: boolean;
  setAnnotationMode: (enabled: boolean) => void;

  activeFileId: string | null;
  setActiveFileId: (id: string | null) => void;
  activeFileIndex: number;
  setActiveFileIndex: (index: number) => void;

  getScrollState: () => ScrollState;
  getZoomState: () => ZoomState;
  getPanState: () => PanState;
  getSelectionState: () => SelectionState;
  getSpreadState: () => SpreadState;
  getRotationState: () => RotationState;
  getSearchState: () => SearchState;
  getThumbnailAPI: () => ThumbnailAPIWrapper | null;
  getExportState: () => ExportState;
  getBookmarkState: () => BookmarkState;
  hasBookmarkSupport: () => boolean;
  getAttachmentState: () => AttachmentState;
  hasAttachmentSupport: () => boolean;
  getDocumentPermissions: () => DocumentPermissionsState;
  hasPermission: (flag: PdfPermissionFlag) => boolean;

  registerImmediateZoomUpdate: (
    callback: (percent: number) => void,
  ) => () => void;
  registerImmediateScrollUpdate: (
    callback: (currentPage: number, totalPages: number) => void,
  ) => () => void;
  registerImmediateSpreadUpdate: (
    callback: (mode: SpreadMode) => void,
  ) => () => void;
  registerImmediatePanUpdate: (
    callback: (isPanning: boolean) => void,
  ) => () => void;
  registerImmediateRotationUpdate: (
    callback: (rotation: number) => void,
  ) => () => void;

  zoomRestorePendingRef: MutableRefObject<boolean>;
  
  zoomRestoreSettledTick: number;
  notifyZoomRestoreSettled: () => void;

  triggerImmediateScrollUpdate: (
    currentPage: number,
    totalPages: number,
  ) => void;
  triggerImmediateZoomUpdate: (zoomPercent: number) => void;
  triggerImmediateSpreadUpdate: (mode: SpreadMode) => void;
  triggerImmediatePanUpdate: (isPanning: boolean) => void;
  triggerImmediateRotationUpdate: (rotation: number) => void;

  scrollActions: ScrollActions;
  zoomActions: ZoomActions;
  panActions: PanActions;
  selectionActions: SelectionActions;
  spreadActions: SpreadActions;
  rotationActions: RotationActions;
  searchActions: SearchActions;
  exportActions: ExportActions;
  bookmarkActions: BookmarkActions;
  attachmentActions: AttachmentActions;
  printActions: PrintActions;

  registerBridge: <K extends BridgeKey>(
    type: K,
    ref: BridgeRef<BridgeStateMap[K], BridgeApiMap[K]> | null,
  ) => void;

  applyChanges: (() => Promise<void>) | null;
  setApplyChanges: (fn: (() => Promise<void>) | null) => void;

  pdfRenderMode: PdfRenderMode;
  cyclePdfRenderMode: () => void;
}

export const ViewerContext = createContext<ViewerContextType | null>(null);

export const useViewer = (): ViewerContextType => {
  const context = useContext(ViewerContext);
  if (!context) {
    throw new Error("useViewer must be used within a ViewerProvider");
  }
  return context;
};
