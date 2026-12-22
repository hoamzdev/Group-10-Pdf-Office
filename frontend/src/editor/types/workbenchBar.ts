import React from "react";
import type { FileId } from "@editor/types/file";
import type { HVHFileStub } from "@editor/types/fileContext";

export type WorkbenchBarSection =
  | "bar-lead"
  | "bar"
  | "top"
  | "middle"
  | "bottom"
  | "tool-panel";

export type WorkbenchBarAction = () => void;

export interface WorkbenchBarRenderContext {
  id: string;
  disabled: boolean;
  allButtonsDisabled: boolean;
  action?: WorkbenchBarAction;
  triggerAction: () => void;
  active: boolean;
}

export interface WorkbenchBarButtonConfig {
  
  id: string;
  
  icon?: React.ReactNode;
  
  tooltip?: React.ReactNode;
  
  ariaLabel?: string;
  
  templateKey?: string;
  
  section?: WorkbenchBarSection;
  
  order?: number;
  
  disabled?: boolean;
  
  visible?: boolean;
  
  render?: (ctx: WorkbenchBarRenderContext) => React.ReactNode;
  
  className?: string;
  
  active?: boolean;
}

export interface WorkbenchExportFile {
  file: File;
  
  fileId?: FileId;
  
  stub?: HVHFileStub;
}

export interface WorkbenchExportOptions {
  
  commitEdits?: boolean;
}

export interface WorkbenchViewFileActions {
  
  getExportFiles?: (
    options?: WorkbenchExportOptions,
  ) => Promise<WorkbenchExportFile[] | null>;
  onClose?: () => void;
}
