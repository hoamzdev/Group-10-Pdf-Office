import { useMemo } from "react";
import { useAllFiles } from "@editor/contexts/FileContext";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useNavigationState } from "@editor/contexts/NavigationContext";
import { HVHFile, HVHFileStub } from "@editor/types/fileContext";

export function useViewScopedFiles(ignoreViewerScope = false): HVHFile[] {
  const { activeFileIndex } = useViewer();
  const { files: allFiles } = useAllFiles();
  const { workbench } = useNavigationState();

  return useMemo(() => {
    if (workbench === "viewer" && !ignoreViewerScope) {
      const viewerFile = allFiles[activeFileIndex];
      return viewerFile ? [viewerFile] : allFiles;
    }

    return allFiles;
  }, [workbench, allFiles, activeFileIndex, ignoreViewerScope]);
}

export function useViewScopedFileStubs(
  ignoreViewerScope = false,
): HVHFileStub[] {
  const scopedFiles = useViewScopedFiles(ignoreViewerScope);
  const { fileStubs } = useAllFiles();

  return useMemo(() => {
    const stubsById = new Map(fileStubs.map((stub) => [stub.id, stub]));
    return scopedFiles
      .map((file) => stubsById.get(file.fileId))
      .filter((stub): stub is HVHFileStub => stub != null);
  }, [scopedFiles, fileStubs]);
}
