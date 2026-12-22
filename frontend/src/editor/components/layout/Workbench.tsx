import { useState, useEffect, useRef, Suspense, lazy } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { Box, Loader, Center, Stack, Text } from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { useFileHandler } from "@editor/hooks/useFileHandler";
import { useAllFiles } from "@editor/contexts/FileContext";
import {
  useNavigationState,
  useNavigationActions,
} from "@editor/contexts/NavigationContext";
import { isBaseWorkbench } from "@editor/types/workbench";
import { VIEWER_SUPPORTED_EXTENSIONS } from "@editor/utils/fileUtils";
import { useIsPhone } from "@editor/hooks/useIsMobile";
import styles from "@editor/components/layout/Workbench.module.css";

import WorkbenchBar from "@editor/components/shared/WorkbenchBar";
import {
  useIsWorkbenchFileDragOver,
  useWorkbenchFileDrop,
} from "@editor/components/layout/useWorkbenchFileDrop";
import { useTitleBarStrip } from "@editor/contexts/TitleBarStripContext";
import WorkbenchFloatingSearch from "@editor/components/shared/WorkbenchFloatingSearch";
import LandingPage from "@editor/components/shared/LandingPage";
import DismissAllErrorsButton from "@editor/components/shared/DismissAllErrorsButton";
import { NotificationBell } from "@editor/components/notifications/NotificationBell";

const FileEditor = lazy(
  () => import("@editor/components/fileEditor/FileEditor"),
);
const PageTracks = lazy(
  () => import("@editor/components/pageTracks/PageTracks"),
);
const Viewer = lazy(() => import("@editor/components/viewer/Viewer"));
const FileManagerView = lazy(
  () => import("@editor/components/filesPage/FileManagerView"),
);

export default function Workbench() {

  const takeover = null;
  const strip = useTitleBarStrip();

  const { files: activeFiles, fileIds } = useAllFiles();
  const { workbench: currentView } = useNavigationState();
  const { actions: navActions } = useNavigationActions();
  const setCurrentView = navActions.setWorkbench;
  const { previewFile, setPreviewFile, customWorkbenchViews, readerMode } =
    useToolWorkflow();

  const { handleToolSelect } = useToolWorkflow();
  
  const isPhone = useIsPhone();

  const { selectedTool: selectedToolId } = useNavigationState();

  const { toolRegistry } = useToolWorkflow();
  const selectedTool = selectedToolId ? toolRegistry[selectedToolId] : null;
  const { addFiles } = useFileHandler();
  const hasFiles = activeFiles.length > 0;
  const { t } = useTranslation();

  const acceptsFileDrops = !takeover;
  const dropHandlers = useWorkbenchFileDrop(acceptsFileDrops);
  const isFileDragOver = useIsWorkbenchFileDragOver() && acceptsFileDrops;

  const [viewerToolbarCollapsed, setViewerToolbarCollapsed] = useState(false);
  const showReopenTab = currentView === "viewer" && viewerToolbarCollapsed;

  const activeCustomView = customWorkbenchViews.find(
    (v) => v.workbenchId === currentView,
  );
  const topControlsAvailable =
    currentView !== "signing" && !activeCustomView?.hideTopControls;
  const hasWorkbenchContent =
    hasFiles ||
    fileIds.length > 0 ||
    !isBaseWorkbench(currentView) ||
    
    currentView === "myFiles" ||
    currentView === "signing";

  const showWorkbenchBar =
    topControlsAvailable && hasWorkbenchContent && !readerMode && !takeover;
  const showFloatingSearch =
    topControlsAvailable &&
    !hasWorkbenchContent &&
    !readerMode &&
    !takeover &&
    !strip.enabled;

  const prevReaderModeRef = useRef(readerMode);
  useEffect(() => {
    if (readerMode !== prevReaderModeRef.current) {
      setViewerToolbarCollapsed(readerMode);
      prevReaderModeRef.current = readerMode;
    }
  }, [readerMode]);

  const handlePreviewClose = () => {
    setPreviewFile(null);
    const previousMode = sessionStorage.getItem("previousMode");
    if (previousMode === "split") {
      
      handleToolSelect("split");
      sessionStorage.removeItem("previousMode");
    } else if (previousMode === "compress") {
      handleToolSelect("compress");
      sessionStorage.removeItem("previousMode");
    } else if (previousMode === "convert") {
      handleToolSelect("convert");
      sessionStorage.removeItem("previousMode");
    } else {
      setCurrentView("fileEditor");
    }
  };

  const renderMainContent = () => {

    if (takeover) return takeover;

    if (!isBaseWorkbench(currentView)) {
      const customView = customWorkbenchViews.find(
        (view) => view.workbenchId === currentView && view.data != null,
      );
      if (customView) {
        const CustomComponent = customView.component;
        return <CustomComponent data={customView.data} />;
      }
    }

    if (currentView === "signing") return null;

    if (currentView === "myFiles") {
      return <FileManagerView />;
    }

    if (activeFiles.length === 0) {

      if (fileIds.length > 0) {
        return (
          <Center h="100%" w="100%">
            <Stack align="center" gap="md">
              <Loader size="lg" />
              <Text c="dimmed" size="sm">
                {t("fileManager.loadingFiles", "Loading files...")}
              </Text>
            </Stack>
          </Center>
        );
      }
      return <LandingPage />;
    }

    switch (currentView) {
      case "fileEditor":
        return (
          <FileEditor
            toolMode={!!selectedToolId}
            supportedExtensions={
              selectedTool?.supportedFormats || VIEWER_SUPPORTED_EXTENSIONS
            }
            {...(!selectedToolId && {
              onOpenPageEditor: () => {
                setCurrentView("pageEditor");
              },
              onMergeFiles: (filesToMerge) => {
                addFiles(filesToMerge);
                setCurrentView("viewer");
              },
            })}
          />
        );

      case "viewer":
        return (
          <Viewer previewFile={previewFile} onClose={handlePreviewClose} />
        );

      case "pageEditor":
        return <PageTracks />;

      default:
        return null;
    }
  };

  return (
    <Box
      className="flex-1 h-full min-w-0 relative flex flex-col"
      data-tour="workbench"
      style={{ backgroundColor: "var(--c-bg)", minWidth: 0, minHeight: 0 }}
      {...dropHandlers}
    >
      {isFileDragOver && (
        <div className={styles.fileDropOverlay} aria-live="polite">
          <span className={styles.fileDropOverlayIcon}>
            <Icon name="file-up" size="2.5rem" />
          </span>
          {t(
            "workbench.dropOverlay",
            "Drop files to add them to the workbench",
          )}
        </div>
      )}
      {/* Phone only: above that the rail carries the bell, and here no bar does. */}
      {isPhone && !showWorkbenchBar && topControlsAvailable && (
        <div style={{ position: "absolute", top: 12, right: 12, zIndex: 20 }}>
          <NotificationBell />
        </div>
      )}

      {showWorkbenchBar && (
        <div className={styles.workbenchBarShell}>
          <div className={styles.workbenchBarWrapper}>
            <div className={styles.workbenchBarInner}>
              <WorkbenchBar
                currentView={currentView}
                setCurrentView={setCurrentView}
                hasFiles={hasFiles}
                viewerToolbarCollapsed={viewerToolbarCollapsed}
                onCollapseViewerToolbar={setViewerToolbarCollapsed}
              />
            </div>
          </div>
          {/* Reopen tab for the retracted viewer tool row. */}
          {showReopenTab && (
            <Button
              type="button"
              variant="quiet"
              className={styles.workbenchBarReopenTab}
              onClick={() => setViewerToolbarCollapsed(false)}
              aria-expanded={false}
              aria-label={t("workbenchBar.showToolbar", "Show toolbar")}
              title={t("workbenchBar.showToolbar", "Show toolbar")}
              leftSection={<Icon name="chevron-down" size={"1rem"} />}
            />
          )}
        </div>
      )}
      {showFloatingSearch && <WorkbenchFloatingSearch />}

      {/* Dismiss All Errors Button */}
      <DismissAllErrorsButton />

      {/* Main content area */}
      <Box
        className={`flex-1 min-h-0 z-10 ${currentView === "pageEditor" ? "relative flex flex-col" : `relative ${styles.workbenchScrollable}`}`}
        style={{
          transition: "opacity 0.15s ease-in-out",

          minWidth: 0,
          ...(currentView === "pageEditor" && { height: 0 }),
        }}
      >
        <Suspense
          fallback={
            <Center style={{ height: "100%" }}>
              <Loader />
            </Center>
          }
        >
          {renderMainContent()}
        </Suspense>
      </Box>
    </Box>
  );
}
