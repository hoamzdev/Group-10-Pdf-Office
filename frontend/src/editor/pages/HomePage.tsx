import {
  forwardRef,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { Group, useDirection } from "@mantine/core";
import { useSidebarContext } from "@editor/contexts/SidebarContext";
import { useDocumentMeta } from "@editor/hooks/useDocumentMeta";
import urlSeoOverrides from "@editor/data/urlSeoOverrides.json";
import { useBaseUrl } from "@editor/hooks/useBaseUrl";
import { useIsMobile, useIsTouch } from "@editor/hooks/useIsMobile";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { LogoIcon } from "@editor/components/shared/LogoIcon";
import { Wordmark } from "@editor/components/shared/Wordmark";
import { useFileContext } from "@editor/contexts/file/fileHooks";
import {
  useNavigationState,
  useNavigationActions,
  useNavigationGuard,
} from "@editor/contexts/NavigationContext";
import { isApplyingRestoredView } from "@editor/services/workbenchSession";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useLocation, useNavigate } from "react-router-dom";

import { Icon } from "@editor/ui/Icon";
import RightSidebar from "@editor/components/tools/RightSidebar";
import { ReaderRail } from "@editor/components/viewer/readerRail/ReaderRail";
import { ReaderSuperSearch } from "@editor/components/viewer/readerRail/ReaderSuperSearch";
import { useTitleBarStrip } from "@editor/contexts/TitleBarStripContext";
import Workbench from "@editor/components/layout/Workbench";
import FileSidebar from "@editor/components/shared/FileSidebar";
import FileManager from "@editor/components/FileManager";
import {
  getStartupNavigationAction,
  getDefaultWorkbenchForFileCount,
} from "@editor/utils/homePageNavigation";
import { EDITOR_BASENAME } from "@editor/routes/editorBasename";
import { READER_PATH } from "@editor/routes/readerRoute";
import { PolicyAutoRunController } from "@editor/components/policies";
import { usePoliciesEnabled } from "@editor/components/policies";
import { QuickNavHostBridge } from "@editor/components/shared/quickNav/QuickNavHostBridge";
import type { QuickNavToolReasons } from "@editor/contexts/QuickNavHostContext";
import { useQuickNavHost } from "@editor/contexts/QuickNavHostContext";
import { SignMenu } from "@editor/components/shared/signing/SignMenu";
import { useOpenSigning } from "@editor/hooks/signing/useOpenSigning";
import { usePreferences } from "@editor/contexts/PreferencesContext";
import {
  consumeReaderModeFromPreference,
  consumeReaderModeRequest,
} from "@editor/utils/pendingReaderMode";
import {
  FilesPageProvider,
  useFilesPage,
} from "@editor/contexts/FilesPageContext";
import { useFolders } from "@editor/contexts/FolderContext";
import { useNewFolderFlow } from "@editor/hooks/useNewFolderFlow";
import { NewFolderButton } from "@editor/components/filesPage/NewFolderButton";
import MobileUploadModal from "@editor/components/shared/MobileUploadModal";
import { useLibraryRefresh } from "@editor/hooks/useLibraryRefresh";
import { canPickDirectory } from "@editor/services/directoryPicker";
import { useLibraryUpload } from "@editor/components/filesPage/useLibraryUpload";
import { useProcessingFolderCreation } from "@editor/hooks/useProcessingFolderCreation";
import { consumeProcessingFolderCreationRequest } from "@editor/utils/pendingProcessingFolderCreation";
import type { FileSidebarProps } from "@editor/components/shared/FileSidebar";

import { Button } from "@editor/ui/Button";
import { SectorResizeHandle } from "@editor/components/layout/SectorResizeHandle";
import { useIsFullscreenExpanded } from "@editor/components/tools/FullscreenToolPanel";
import { useToolPanelDefaultWidthPx } from "@editor/hooks/useToolPanelSize";
import {
  LEFT_SIDEBAR_DEFAULT_WIDTH,
  LEFT_SIDEBAR_MIN_WIDTH,
  RIGHT_PANEL_MIN_WIDTH,
  useResizableSectors,
} from "@editor/hooks/useResizableSectors";
import "@editor/components/layout/WorkspaceFrame.css";
import "@editor/pages/HomePage.css";

const SWIPE_HINT_SEEN_STORAGE_KEY = "hvh.mobileSwipeHintSeen";

const WINGS_FALLBACK_MS = 220;
const WINGS_HEADROOM_MS = 60;

function wingsDurationMs(): number {
  if (typeof window === "undefined") return WINGS_FALLBACK_MS;
  const token = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--wings-ms")
    .trim();
  const parsed = Number.parseFloat(token);
  if (!Number.isFinite(parsed) || parsed <= 0) return WINGS_FALLBACK_MS;
  return token.endsWith("ms") ? parsed : parsed * 1000;
}

function readSwipeHintSeen(): boolean {
  try {
    return window.localStorage.getItem(SWIPE_HINT_SEEN_STORAGE_KEY) === "true";
  } catch {
    return true;
  }
}

type MobileView = "tools" | "workbench";

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const policiesEnabled = usePoliciesEnabled();
  const { sidebarRefs } = useSidebarContext();

  const { quickAccessRef, toolPanelRef } = sidebarRefs;

  const {
    selectedTool,
    selectedToolKey,
    handleToolSelect,
    handleBackToTools,
    readerMode,
    setReaderMode,
    setLeftPanelView,
    customWorkbenchViews,
  } = useToolWorkflow();

  const navigate = useNavigate();
  const { config } = useAppConfig();
  const mustSignIn = false;

  const strip = useTitleBarStrip();
  const processingFolderCreation = useProcessingFolderCreation();
  const isMobile = useIsMobile();
  const isTouch = useIsTouch();
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [activeMobileView, setActiveMobileView] = useState<MobileView>("tools");
  const isProgrammaticScroll = useRef(false);
  const location = useLocation();
  useEffect(() => {
    if (
      processingFolderCreation.open &&
      consumeProcessingFolderCreationRequest()
    ) {
      processingFolderCreation.open();
    }
  }, [location.key, processingFolderCreation.open]);

  const openSettings = useCallback(() => {
    navigate("/settings");
  }, [navigate]);

  const { activeFiles } = useFileContext();
  const navigationState = useNavigationState();
  const { requestNavigation } = useNavigationGuard();
  const quickNavHost = useQuickNavHost();
  const openSigning = useOpenSigning();
  const [mobileSignOpen, setMobileSignOpen] = useState(false);

  const consumedReaderRequest = useRef(false);
  useEffect(() => {
    if (consumedReaderRequest.current) return;
    consumedReaderRequest.current = true;
    if (consumeReaderModeRequest()) setReaderMode(true);
  }, [setReaderMode]);
  const { actions } = useNavigationActions();

  const { searchInterfaceActions } = useViewer();

  useEffect(() => {
    if (!readerMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
      if (!combo || e.code !== "KeyF") return;
      
      if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"]'))
        return;
      e.preventDefault();
      searchInterfaceActions.open();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readerMode, searchInterfaceActions]);

  const goToDefaultState = useCallback(() => {
    if (navigationState.workbench === "signing") navigate(EDITOR_BASENAME);
    handleBackToTools();
    actions.setWorkbench(getDefaultWorkbenchForFileCount(activeFiles.length));
  }, [
    handleBackToTools,
    actions,
    activeFiles.length,
    navigationState.workbench,
    navigate,
  ]);

  const { preferences } = usePreferences();
  const goToStartupView = useCallback(() => {
    
    startTransition(() => {
      goToDefaultState();
      if (preferences.defaultStartupView === "read") {
        if (location.pathname !== READER_PATH) navigate(READER_PATH);
        setReaderMode(true);
      }
    });
  }, [
    goToDefaultState,
    preferences.defaultStartupView,
    location.pathname,
    navigate,
    setReaderMode,
  ]);

  const derivedFromPath = actions.viewDerivedFromPathRef;
  useEffect(() => {
    if (derivedFromPath.current === location.pathname) return;
    if (location.pathname.startsWith("/files")) {
      if (navigationState.workbench !== "myFiles") {
        actions.setWorkbench("myFiles");
      }
    } else if (location.pathname === "/shared-sign") {
      actions.setToolAndWorkbench(null, "signing");
    } else if (
      navigationState.workbench === "myFiles" ||
      navigationState.workbench === "signing"
    ) {

      if (isApplyingRestoredView()) return;
      actions.setWorkbench(getDefaultWorkbenchForFileCount(activeFiles.length));
    }
    derivedFromPath.current = location.pathname;
    // Deliberately not keyed on the workbench: this reacts to the path only.
  }, [location.pathname, actions, derivedFromPath, activeFiles.length]);

  const wasInLibraryRef = useRef(navigationState.workbench === "myFiles");
  useEffect(() => {
    const inLibrary = navigationState.workbench === "myFiles";
    if (inLibrary === wasInLibraryRef.current) return;
    wasInLibraryRef.current = inLibrary;
    const onFilesPath = location.pathname.startsWith("/files");
    if (inLibrary && !onFilesPath) {
      navigate("/files");
    } else if (!inLibrary && onFilesPath && !readerMode) {

      navigate(EDITOR_BASENAME);
    }
  }, [navigationState.workbench, location.pathname, navigate, readerMode]);

  const readerDerivedFromPath = useRef<string | null>(null);
  useEffect(() => {
    if (readerDerivedFromPath.current === location.pathname) return;
    const isMount = readerDerivedFromPath.current === null;
    readerDerivedFromPath.current = location.pathname;
    const onReadPath = location.pathname.startsWith(READER_PATH);

    if (
      isMount &&
      readerMode &&
      !onReadPath &&
      consumeReaderModeFromPreference()
    ) {
      navigate(READER_PATH, { replace: true });
      return;
    }
    if (onReadPath !== readerMode) setReaderMode(onReadPath);
  }, [location.pathname, readerMode, setReaderMode, navigate]);

  const [wingsMounted, setWingsMounted] = useState(!readerMode);
  const [wingsPhase, setWingsPhase] = useState<"leaving" | "returning" | null>(
    null,
  );
  const readingRef = useRef(readerMode);
  useEffect(() => {
    if (readingRef.current === readerMode) return;
    readingRef.current = readerMode;
    const slide = wingsDurationMs() + WINGS_HEADROOM_MS;
    if (readerMode) {
      setWingsPhase("leaving");
      const gone = window.setTimeout(() => {
        setWingsPhase(null);
        setWingsMounted(false);
      }, slide);
      return () => window.clearTimeout(gone);
    }
    setWingsMounted(true);
    setWingsPhase("returning");
    const settled = window.setTimeout(() => setWingsPhase(null), slide);
    return () => window.clearTimeout(settled);
  }, [readerMode]);

  const wasReadingRef = useRef(readerMode);
  useEffect(() => {
    if (readerMode === wasReadingRef.current) return;
    wasReadingRef.current = readerMode;
    const onReadPath = location.pathname.startsWith(READER_PATH);
    if (readerMode && !onReadPath) {
      navigate(READER_PATH, {
        replace: consumeReaderModeFromPreference(),
      });
    } else if (!readerMode && onReadPath) {
      navigate(EDITOR_BASENAME);
    }
  }, [readerMode, location.pathname, navigate]);

  const { setActiveFileIndex } = useViewer();
  const prevFileCountRef = useRef(activeFiles.length);

  useEffect(() => {
    const prevCount = prevFileCountRef.current;
    const currentCount = activeFiles.length;

    const action = getStartupNavigationAction(
      prevCount,
      currentCount,
      selectedToolKey,
      navigationState.workbench,
    );

    if (action && !isApplyingRestoredView()) {
      actions.setWorkbench(action.workbench);
      if (typeof action.activeFileIndex === "number") {
        setActiveFileIndex(action.activeFileIndex);
      }
      if (isMobile) {
        setActiveMobileView("workbench");
      }
    }

    prevFileCountRef.current = currentCount;
  }, [
    activeFiles.length,
    actions,
    setActiveFileIndex,
    selectedToolKey,
    navigationState.workbench,
    isMobile,
  ]);

  const isWorkspaceHub =
    navigationState.workbench === "myFiles" ||
    navigationState.workbench === "signing";
  const hideToolPanel =
    isWorkspaceHub ||
    (customWorkbenchViews.find(
      (v) => v.workbenchId === navigationState.workbench,
    )?.hideToolPanel ??
      false);

  const { dir } = useDirection();
  const isRtl = dir === "rtl";
  const workspaceRowRef = useRef<HTMLDivElement | null>(null);
  const fullscreenExpanded = useIsFullscreenExpanded();
  const defaultRightWidthPx = useToolPanelDefaultWidthPx();
  const [isToolPanelCollapsed, setIsToolPanelCollapsed] = useState(false);
  const showLeftSector =
    !isMobile && wingsMounted && navigationState.workbench !== "signing";
  const showRightSector =
    !isMobile && wingsMounted && !hideToolPanel && !isToolPanelCollapsed;
  const {
    activeSide: resizingSide,
    effectiveLeftWidth,
    effectiveRightWidth,
    maxLeftWidth,
    maxRightWidth,
    handleResizePointerDown,
    stepResize,
    resetSectorWidth,
  } = useResizableSectors({
    containerRef: workspaceRowRef,
    leftRef: quickAccessRef,
    rightRef: toolPanelRef,
    hasLeft: showLeftSector,
    hasRight: showRightSector && !fullscreenExpanded,
    defaultRightWidth: defaultRightWidthPx,
    isRtl,
    disabled: isMobile,
  });

  const brandAltText = t("home.mobile.brandAlt", "HVH PDF logo");

  const quickNavToolReasons: QuickNavToolReasons = useMemo(() => ({}), []);

  const openFromComputerRef = useRef<(() => void) | null>(null);

  const openFromComputerPending = useRef(false);
  const registerOpenFromComputer = useCallback((open: (() => void) | null) => {
    openFromComputerRef.current = open;
    if (open && openFromComputerPending.current) {
      openFromComputerPending.current = false;
      open();
    }
  }, []);
  const openFromComputer = useCallback(() => {
    if (openFromComputerRef.current) {
      openFromComputerRef.current();
      return;
    }

    openFromComputerPending.current = true;
    setReaderMode(false);
  }, [setReaderMode]);

  const [showSwipeHint, setShowSwipeHint] = useState(
    () => !readSwipeHintSeen(),
  );
  const dismissSwipeHint = useCallback(() => {
    setShowSwipeHint((shown) => {
      if (shown) {
        try {
          window.localStorage.setItem(SWIPE_HINT_SEEN_STORAGE_KEY, "true");
        } catch {
          // private mode / quota: silently no-op
        }
      }
      return false;
    });
  }, []);

  useEffect(() => {
    if (!isMobile || !isTouch || !showSwipeHint) return;
    const timer = window.setTimeout(dismissSwipeHint, 8000);
    return () => window.clearTimeout(timer);
  }, [isMobile, isTouch, showSwipeHint, dismissSwipeHint]);

  const handleSelectMobileView = useCallback(
    (view: MobileView) => {
      setActiveMobileView(view);
      dismissSwipeHint();
    },
    [dismissSwipeHint],
  );

  const leaveMyFiles = useCallback(() => {
    if (isWorkspaceHub) navigate(EDITOR_BASENAME);
  }, [navigationState.workbench, navigate]);

  useEffect(() => {
    if (isMobile) {
      const container = sliderRef.current;
      if (container) {
        isProgrammaticScroll.current = true;
        const offset = activeMobileView === "tools" ? 0 : container.offsetWidth;
        container.scrollTo({ left: offset, behavior: "smooth" });

        setTimeout(() => {
          isProgrammaticScroll.current = false;
        }, 500);
      }
      return;
    }

    setActiveMobileView("tools");
    const container = sliderRef.current;
    if (container) {
      container.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [activeMobileView, isMobile]);

  useEffect(() => {
    if (!isMobile) return;

    const container = sliderRef.current;
    if (!container) return;

    let animationFrame = 0;

    const handleScroll = () => {
      if (isProgrammaticScroll.current) {
        return;
      }

      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }

      animationFrame = window.requestAnimationFrame(() => {
        const { scrollLeft, offsetWidth } = container;
        const threshold = offsetWidth / 2;
        const nextView: MobileView =
          scrollLeft >= threshold ? "workbench" : "tools";
        setActiveMobileView((current) => {
          if (current !== nextView) dismissSwipeHint();
          return current === nextView ? current : nextView;
        });
      });
    };

    container.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [isMobile, dismissSwipeHint]);

  useEffect(() => {
    if (isMobile && readerMode) {
      setActiveMobileView("workbench");
    }
  }, [isMobile, readerMode, selectedToolKey]);

  useEffect(() => {
    if (isMobile && hideToolPanel) {
      setActiveMobileView("workbench");
    }
  }, [isMobile, hideToolPanel]);

  useEffect(() => {
    if (isMobile && activeMobileView === "tools" && selectedTool) {
      if (selectedTool.workbench && !selectedTool.component) {
        setLeftPanelView("toolPicker");
      }
    }
  }, [isMobile, activeMobileView, selectedTool, setLeftPanelView]);

  const baseUrl = useBaseUrl();

  const appName = config?.appNameNavbar || "HVH PDF";

  const isEnglish = (i18n.resolvedLanguage || i18n.language || "").startsWith(
    "en",
  );
  const seoOverride = isEnglish
    ? (
        urlSeoOverrides as Record<
          string,
          { title: string; description: string }
        >
      )[location.pathname]
    : undefined;
  const defaultDescription = t(
    "app.description",
    "A free, private PDF editor you can run on any infrastructure.",
  );
  const metaTitle = seoOverride
    ? `${seoOverride.title} - ${appName}`
    : selectedTool
      ? `${selectedTool.name} - ${appName}`
      : appName;
  const metaDescription =
    seoOverride?.description || selectedTool?.description || defaultDescription;
  useDocumentMeta({
    title: metaTitle,
    description: metaDescription,
    ogTitle: metaTitle,
    ogDescription: metaDescription,
    ogUrl:
      seoOverride || selectedTool
        ? `${baseUrl}${window.location.pathname}`
        : baseUrl,
  });

  const mobileNavigation = (
    <div className="mobile-bottom-bar">
      <SignMenu
        opened={mobileSignOpen}
        onClose={() => setMobileSignOpen(false)}
        reasons={quickNavHost?.toolReasons ?? {}}
        items={quickNavHost?.signingItems ?? []}
        onOpenSigning={openSigning}
        onSelect={(tool) => {
          handleToolSelect(tool);
          setActiveMobileView("tools");
        }}
      >
        <Button
          variant="tertiary"
          className="mobile-bottom-button"
          aria-label={
            quickNavHost?.signingBadge
              ? t(
                  "signMenu.triggerUnreadCount",
                  "Sign · {{count}} unread sessions",
                  { count: quickNavHost.signingBadge },
                )
              : t("signMenu.title", "Sign")
          }
          onClick={() => {
            setMobileSignOpen((open) => !open);
          }}
        >
          <Icon name="pen-tool" size="1.5rem" />
          {quickNavHost && quickNavHost.signingBadge > 0 && (
            <span className="sign-menu__trigger-badge" aria-hidden>
              {quickNavHost.signingBadge}
            </span>
          )}
          <span className="mobile-bottom-button-label">
            {t("signMenu.title", "Sign")}
          </span>
        </Button>
      </SignMenu>
      <Button
        variant="tertiary"
        className="mobile-bottom-button"
        aria-label={t("quickAccess.allTools", "Tools")}
        onClick={() => {
          leaveMyFiles();
          handleBackToTools();
          if (isMobile) {
            setActiveMobileView("tools");
          }
        }}
      >
        <Icon name="layout-grid" size={"1.5rem"} />
        <span className="mobile-bottom-button-label">
          {t("quickAccess.allTools", "Tools")}
        </span>
      </Button>
      <Button
        variant="tertiary"
        className="mobile-bottom-button"
        aria-label={t("home.mobile.openFiles", "Open files")}
        onClick={() => {
          navigate("/files");
        }}
      >
        <Icon name="folder" size="1.5rem" />
        <span className="mobile-bottom-button-label">
          {t("quickAccess.files", "Files")}
        </span>
      </Button>
      <Button
        variant="tertiary"
        className="mobile-bottom-button"
        aria-label={t("quickAccess.config", "Config")}
        onClick={openSettings}
      >
        <Icon name="settings" size="1.5rem" />
        <span className="mobile-bottom-button-label">
          {t("quickAccess.config", "Config")}
        </span>
      </Button>
    </div>
  );

  return (
    <div className="h-screen overflow-hidden">
      {processingFolderCreation.dialog}
      {policiesEnabled && <PolicyAutoRunController />}
      <QuickNavHostBridge
        requestNavigation={requestNavigation}
        readerMode={readerMode}
        fileLibrary={navigationState.workbench === "myFiles"}
        onSetReaderMode={setReaderMode}
        onGoToDefaultState={goToDefaultState}
        onGoToStartupView={goToStartupView}
        onSelectTool={handleToolSelect}
        activeTool={selectedToolKey}
        onShowFileLibrary={() => actions.setWorkbench("myFiles")}
        onCreateProcessingFolder={processingFolderCreation.open}
        toolReasons={quickNavToolReasons}
        onOpenFromComputer={
          navigationState.workbench === "myFiles" ? undefined : openFromComputer
        }
      />
      <FilesPageProvider>
        {/* Keep signing in the same tree across breakpoints to preserve drafts and placed signatures. */}
        {isMobile && navigationState.workbench !== "signing" ? (
          <div className="mobile-layout" data-files-mode={isWorkspaceHub}>
            {/* The library brings its own tabs and folder path, so the
              tools/workspace toggle would only cost it vertical space. Every
              other view keeps the toggle. */}
            {!isWorkspaceHub && (
              <div className="mobile-toggle">
                <div className="mobile-brand">
                  <LogoIcon className="mobile-brand-icon" />
                  <Wordmark alt={brandAltText} className="mobile-brand-text" />
                </div>
                <div
                  className="mobile-toggle-buttons"
                  role="tablist"
                  aria-label={t(
                    "home.mobile.viewSwitcher",
                    "Switch workspace view",
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMobileView === "tools"}
                    className={`mobile-toggle-button ${activeMobileView === "tools" ? "active" : ""}`}
                    onClick={() => handleSelectMobileView("tools")}
                  >
                    {t("home.mobile.tools", "Tools")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMobileView === "workbench"}
                    className={`mobile-toggle-button ${activeMobileView === "workbench" ? "active" : ""}`}
                    onClick={() => handleSelectMobileView("workbench")}
                  >
                    {t("home.mobile.workspace", "Workspace")}
                  </button>
                </div>
              </div>
            )}
            {isWorkspaceHub ? (
              
              <div className="mobile-files-full">
                <div className="flex-1 min-h-0 flex" style={{ minWidth: 0 }}>
                  <Workbench />
                </div>
              </div>
            ) : (
              <div className="mobile-slider-wrap">
                <div ref={sliderRef} className="mobile-slider">
                  <div
                    className="mobile-slide"
                    aria-label={t(
                      "home.mobile.toolsSlide",
                      "Tool selection panel",
                    )}
                  >
                    <div className="mobile-slide-content">
                      <RightSidebar />
                    </div>
                  </div>
                  <div
                    className="mobile-slide"
                    aria-label={t(
                      "home.mobile.workbenchSlide",
                      "Workspace panel",
                    )}
                  >
                    <div className="mobile-slide-content">
                      <div
                        className="flex-1 min-h-0 flex"
                        style={{ minWidth: 0 }}
                      >
                        <Workbench />
                      </div>
                    </div>
                  </div>
                </div>
                {isTouch && showSwipeHint && (
                  <span className="mobile-swipe-hint" aria-hidden="true">
                    {t(
                      "home.mobile.swipeHint",
                      "Swipe left or right to switch views",
                    )}
                  </span>
                )}
              </div>
            )}
            {mobileNavigation}
          </div>
        ) : (
          <Group
            ref={workspaceRowRef}
            align={isMobile ? "stretch" : "flex-start"}
            gap={0}
            wrap="nowrap"
            h="100%"
            className="flex-nowrap flex"
            bg="var(--c-bg)"
            data-wings={wingsPhase ?? undefined}
            style={{ flexDirection: isMobile ? "column" : "row" }}
          >
            {/* Reading leaves the document and nothing beside it, so the wing goes
                rather than shrinking to a rail. Everywhere else it is fixed open. */}
            {wingsMounted && navigationState.workbench !== "signing" && (
              <div className="workspace-frame">
                <MyFilesAwareFileSidebar
                  ref={quickAccessRef}
                  width={effectiveLeftWidth}
                  accountHoisted
                  active={navigationState.workbench === "myFiles"}
                  onOpenSettings={openSettings}
                  onRegisterOpenFromComputer={registerOpenFromComputer}
                />
              </div>
            )}
            {showLeftSector && !wingsPhase && (
              <SectorResizeHandle
                side="left"
                isDragging={resizingSide === "left"}
                currentWidth={effectiveLeftWidth ?? LEFT_SIDEBAR_DEFAULT_WIDTH}
                minWidth={LEFT_SIDEBAR_MIN_WIDTH}
                maxWidth={maxLeftWidth}
                isRtl={isRtl}
                ariaLabel={t(
                  "layout.resizeLeftSidebar",
                  "Resize files sidebar",
                )}
                onPointerDown={(e) => handleResizePointerDown("left", e)}
                onDoubleClick={() => resetSectorWidth("left")}
                onStepResize={(delta) => stepResize("left", delta)}
              />
            )}
            <Workbench />
            {isMobile && mobileNavigation}
            {wingsMounted && !hideToolPanel && !fullscreenExpanded && !isMobile && (
              <button
                type="button"
                aria-label={
                  isToolPanelCollapsed
                    ? t("toolPanel.show", "Hiện công cụ")
                    : t("toolPanel.hide", "Ẩn công cụ")
                }
                title={
                  isToolPanelCollapsed
                    ? t("toolPanel.show", "Hiện công cụ")
                    : t("toolPanel.hide", "Ẩn công cụ")
                }
                onClick={() => setIsToolPanelCollapsed((prev) => !prev)}
                style={{
                  alignSelf: "center",
                  flexShrink: 0,
                  width: "1.1rem",
                  height: "3.25rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                  border: isToolPanelCollapsed
                    ? "1px solid #dc2626"
                    : "1px solid var(--c-border-subtle)",
                  borderRight: isToolPanelCollapsed ? "none" : undefined,
                  borderRadius: isToolPanelCollapsed
                    ? "0.45rem 0 0 0.45rem"
                    : "0.45rem",
                  background: isToolPanelCollapsed
                    ? "#dc2626"
                    : "var(--c-bg-raised)",
                  color: isToolPanelCollapsed
                    ? "#ffffff"
                    : "var(--c-text-subtle)",
                  cursor: "pointer",
                  zIndex: 20,
                  marginInline: isToolPanelCollapsed ? 0 : "0.1rem",
                }}
              >
                <Icon
                  name={isToolPanelCollapsed ? "chevron-left" : "chevron-right"}
                  size="0.9rem"
                />
              </button>
            )}
            {showRightSector && !wingsPhase && !fullscreenExpanded && (
              <SectorResizeHandle
                side="right"
                isDragging={resizingSide === "right"}
                currentWidth={effectiveRightWidth ?? defaultRightWidthPx}
                minWidth={RIGHT_PANEL_MIN_WIDTH}
                maxWidth={maxRightWidth}
                isRtl={isRtl}
                ariaLabel={t("layout.resizeRightPanel", "Resize tools panel")}
                onPointerDown={(e) => handleResizePointerDown("right", e)}
                onDoubleClick={() => resetSectorWidth("right")}
                onStepResize={(delta) => stepResize("right", delta)}
              />
            )}
            {/* The reader's rail takes the slot the tool panel holds otherwise: the
                panel's controls are the editor's, and reading wants the viewer's.
                Both render together only while the panel is on its way out. */}
            {wingsMounted && !hideToolPanel && !isToolPanelCollapsed && (
              <RightSidebar
                customWidth={effectiveRightWidth}
                isResizing={resizingSide === "right"}
              />
            )}
            {readerMode && <ReaderRail />}
            {readerMode && !strip.enabled && <ReaderSuperSearch />}
          </Group>
        )}
        <FileManager selectedTool={selectedTool} />
      </FilesPageProvider>
    </div>
  );
}

interface MyFilesAwareFileSidebarProps extends FileSidebarProps {
  active: boolean;
}

const MyFilesAwareFileSidebar = forwardRef<
  HTMLDivElement,
  MyFilesAwareFileSidebarProps
>(function MyFilesAwareFileSidebar(props, ref) {
  const { active, ...rest } = props;
  if (!active) {
    return <FileSidebar ref={ref} {...rest} />;
  }
  return <MyFilesSidebarOverrides ref={ref} {...rest} />;
});

const MyFilesSidebarOverrides = forwardRef<HTMLDivElement, FileSidebarProps>(
  function MyFilesSidebarOverrides(props, ref) {
    const { t } = useTranslation();
    const filesPage = useFilesPage();
    const folders = useFolders();
    const handleUpload = useLibraryUpload();
    const {
      addLocalFolder,
      createFolderHere,
      createFolderHereBlockedReason: newFolderDisabledReason,
    } = useNewFolderFlow();
    const { refreshing, refresh: refreshLibrary } = useLibraryRefresh();
    const { config: appConfig } = useAppConfig();
    const [mobileUploadOpen, setMobileUploadOpen] = useState(false);
    const isMobileViewport = useIsMobile();

    const mobileUploadAvailable =
      Boolean(appConfig?.enableMobileScanner) && !isMobileViewport;

    return (
      <>
        <FileSidebar
          ref={ref}
          {...props}
          onUploadFiles={handleUpload}
          extraActions={[
            {
              icon: <Icon name="folder-plus" />,
              label: t("filesPage.newFolder", "New folder"),
              onClick: createFolderHere,
              disabled: newFolderDisabledReason !== null,
              disabledTooltip: newFolderDisabledReason ?? undefined,
              testId: "files-rail-new-folder",
              
              render: () => (
                <NewFolderButton
                  trigger="row"
                  testId="files-rail-new-folder"
                  label={t("filesPage.newFolder", "New folder")}
                  disabledReason={newFolderDisabledReason}
                  currentFolderId={folders.currentFolderId}
                  canAddLocalFolder={canPickDirectory}
                  onAddLocalFolder={() => void addLocalFolder()}
                  onOpenDialog={filesPage.openNewFolderDialog}
                />
              ),
            },
            {
              icon: (
                <Icon
                  name="refresh-cw"
                  className={refreshing ? "file-sidebar-spin" : undefined}
                />
              ),
              label: t("filesPage.refresh", "Refresh"),
              onClick: () => void refreshLibrary(),
              disabled: refreshing,
              testId: "files-rail-refresh",
            },
            ...(mobileUploadAvailable
              ? [
                  {
                    icon: <Icon name="qr-code" />,
                    label: t(
                      "filesPage.uploadFromMobile",
                      "Upload from Mobile",
                    ),
                    onClick: () => setMobileUploadOpen(true),
                    testId: "files-rail-mobile-upload",
                  },
                ]
              : []),
          ]}
        />
        <MobileUploadModal
          opened={mobileUploadOpen}
          onClose={() => setMobileUploadOpen(false)}
          onFilesReceived={(files) => {
            if (files.length > 0) void handleUpload(files);
          }}
        />
      </>
    );
  },
);
