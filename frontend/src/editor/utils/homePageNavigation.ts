import {
  getDefaultWorkbench,
  type WorkbenchType,
} from "@editor/types/workbench";

export type StartupWorkbench = "viewer" | "fileEditor";

export interface StartupNavigationAction {
  workbench: StartupWorkbench;
  activeFileIndex?: number;
}

export function getDefaultWorkbenchForFileCount(
  fileCount: number,
): WorkbenchType {
  return fileCount > 1 ? "fileEditor" : getDefaultWorkbench();
}

export function getStartupNavigationAction(
  previousFileCount: number,
  currentFileCount: number,
  _selectedToolKey: string | null,
  currentWorkbench: WorkbenchType,
): StartupNavigationAction | null {

  if (currentWorkbench === "myFiles" || currentWorkbench === "signing") {
    return null;
  }

  if (
    previousFileCount > 0 &&
    currentWorkbench === "viewer" &&
    currentFileCount > previousFileCount
  ) {
    return { workbench: "viewer", activeFileIndex: currentFileCount - 1 };
  }

  if (previousFileCount === 0) {
    if (currentFileCount === 1) {
      return { workbench: "viewer", activeFileIndex: 0 };
    }
    if (currentFileCount > 1) {
      return { workbench: "fileEditor" };
    }
  }

  return null;
}
