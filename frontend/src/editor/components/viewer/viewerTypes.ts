export interface AnnotationRect {
  origin: { x: number; y: number };
  size: { width: number; height: number };
}

export interface SignaturePreview {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  signatureData: string; 
  signatureType: "canvas" | "image" | "text";
  color?: string; 
  participantName?: string; 
}

export interface SignatureOverlayAPI {
  getSignaturePreviews: () => SignaturePreview[];
  clearPreviews: () => void;
  deleteSelected: () => void;
  hasSelected: () => boolean;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

export interface ClearDocumentAnnotationsResult {
  available: boolean;
  cleared: boolean;
}

export interface SignatureAPI {
  addImageSignature: (
    signatureData: string,
    x: number,
    y: number,
    width: number,
    height: number,
    pageIndex: number,
  ) => void;
  activateDrawMode: () => void;
  activateSignaturePlacementMode: () => void;
  activateDeleteMode: () => void;
  deleteAnnotation: (annotationId: string, pageIndex: number) => void;
  updateDrawSettings: (color: string, size: number) => void;
  deactivateTools: () => void;
  getPageAnnotations: (pageIndex: number) => Promise<unknown[]>;
  selectAnnotation: (annotationId: string, pageIndex: number) => void;
  moveAnnotation?: (
    pageIndex: number,
    annotationId: string,
    newRect: AnnotationRect,
  ) => void;
}

export interface AnnotationAPI {
  activateAnnotationTool: (
    toolId: AnnotationToolId,
    options?: AnnotationToolOptions,
  ) => void;
  setAnnotationStyle: (
    toolId: AnnotationToolId,
    options?: AnnotationToolOptions,
  ) => void;
  getSelectedAnnotation: () => AnnotationSelection | null;
  deselectAnnotation: () => void;
  updateAnnotation: (
    pageIndex: number,
    annotationId: string,
    patch: AnnotationPatch,
  ) => void;
  deleteAnnotation?: (pageIndex: number, annotationId: string) => void;
  deleteAnnotations?: (
    annotations: Array<{ pageIndex: number; id: string }>,
  ) => void;
  clearDocumentAnnotations?: () => Promise<ClearDocumentAnnotationsResult>;
  createAnnotation?: (
    pageIndex: number,
    annotation: Record<string, unknown>,
  ) => void;
  getSelectedAnnotations?: () => AnnotationSelection[];
  deactivateTools: () => void;
  onAnnotationEvent?: (
    listener: (event: AnnotationEvent) => void,
  ) => void | (() => void);
  getActiveTool?: () => { id: AnnotationToolId } | null;
  purgeAnnotation?: (pageIndex: number, annotationId: string) => void;
  
  moveAnnotation?: (
    pageIndex: number,
    annotationId: string,
    newRect: AnnotationRect,
  ) => void;
}

export interface HistoryAPI {
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  subscribe?: (listener: () => void) => () => void;
  
  purgeByMetadata?: <T>(
    predicate: (metadata: T | undefined) => boolean,
    topic?: string,
  ) => number;
}

export type AnnotationToolId =
  | "select"
  | "highlight"
  | "underline"
  | "strikeout"
  | "squiggly"
  | "ink"
  | "inkHighlighter"
  | "text"
  | "note"
  | "textComment"
  | "insertText"
  | "replaceText"
  | "square"
  | "circle"
  | "line"
  | "lineArrow"
  | "polyline"
  | "polygon"
  | "stamp"
  | "signatureStamp"
  | "signatureInk";

import type { AnnotationEvent } from "@embedpdf/plugin-annotation";
export type { AnnotationEvent } from "@embedpdf/plugin-annotation";

export type AnnotationPatch = Record<string, unknown>;

export interface AnnotationObject {
  id?: string;
  uid?: string;
  pageIndex?: number;
  type?: number;
  subtype?: number;
  inkList?: unknown;
  color?: string;
  strokeColor?: string;
  fillColor?: string;
  backgroundColor?: string;
  textColor?: string;
  opacity?: number;
  strokeOpacity?: number;
  fillOpacity?: number;
  strokeWidth?: number;
  borderWidth?: number;
  lineWidth?: number;
  thickness?: number;
  fontSize?: number;
  fontFamily?: string;
  fontColor?: string;
  interiorColor?: string;
  textAlign?: number;
  endStyle?: string;
  startStyle?: string;
  lineEndingStyles?: { start?: string; end?: string };
  customData?: { toolId?: string; annotationToolId?: string };
  rect?: AnnotationRect;
  contents?: string;
}

export type AnnotationSelection = AnnotationObject & {
  object?: AnnotationObject;
};

export interface AnnotationToolOptions {
  color?: string;
  fillColor?: string;
  strokeColor?: string;
  opacity?: number;
  strokeOpacity?: number;
  fillOpacity?: number;
  thickness?: number;
  borderWidth?: number;
  fontSize?: number;
  fontFamily?: string;
  textAlign?: number; 
  imageSrc?: string;
  imageSize?: { width: number; height: number };
  icon?:
    | "Comment"
    | "Key"
    | "Note"
    | "Help"
    | "NewParagraph"
    | "Paragraph"
    | "Insert";
  contents?: string;
  customData?: Record<string, unknown>;
  flags?: (
    | "invisible"
    | "hidden"
    | "print"
    | "noZoom"
    | "noRotate"
    | "noView"
    | "readOnly"
    | "locked"
    | "toggleNoView"
  )[];
}

export interface AnnotationMenuAnchor {
  annotationId: string;
  pageIndex: number;
  top: number;
  left: number;
}
