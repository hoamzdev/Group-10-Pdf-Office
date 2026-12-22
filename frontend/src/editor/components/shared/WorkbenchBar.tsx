import { usePdfAccess } from "@editor/hooks/usePdfAccess";
import { pdfAllows } from "@editor/services/pdfPermissions";

import { PdfPermissionFlag } from "@embedpdf/models";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@editor/ui/Button";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { SegmentedControl } from "@editor/ui/SegmentedControl";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Icon } from "@editor/ui/Icon";
import {
  clearFilesPageReturnRoute,
  getFilesPageReturnRoute,
  subscribeFilesPageReturnRoute,
} from "@editor/components/filesPage/filesPageReturnRoute";
import { useWorkbenchBar } from "@editor/contexts/WorkbenchBarContext";
import {
  useAllFiles,
  useFileSelection,
  useFileActions,
} from "@editor/contexts/FileContext";
import { isHVHFile } from "@editor/types/fileContext";
import { useFileActionTerminology } from "@editor/hooks/useFileActionTerminology";
import { useFileActionIcons } from "@editor/hooks/useFileActionIcons";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { useNavigationState } from "@editor/contexts/NavigationContext";
import { ViewerContext, useViewer } from "@editor/contexts/ViewerContext";
import { WorkbenchType, isBaseWorkbench } from "@editor/types/workbench";
import SuperSearch from "@editor/components/shared/superSearch/SuperSearch";
import { useEditorSearchScopes } from "@editor/hooks/useSuperSearch";
import { useTitleBarStrip } from "@editor/contexts/TitleBarStripContext";
import ViewerShareButton from "@editor/components/viewer/ViewerShareButton";
import { useSharingEnabled } from "@editor/hooks/useSharingEnabled";
import { usePolicyFileBadges } from "@editor/hooks/usePolicyFileBadges";
import {
  POLICY_IN_FLIGHT_STATUSES,
  usePolicyRuns,
} from "@editor/components/policies";
import {
  WorkbenchBarButtonConfig,
  WorkbenchBarRenderContext,
  WorkbenchBarSection,
} from "@editor/types/workbenchBar";
import WorkbenchBarDesktopActions from "@editor/components/shared/workbenchBar/WorkbenchBarDesktopActions";
import WorkbenchBarMobileActions from "@editor/components/shared/workbenchBar/WorkbenchBarMobileActions";
import WorkbenchBarToolbarHandle from "@editor/components/shared/workbenchBar/WorkbenchBarToolbarHandle";
import { renderWithTooltip } from "@editor/components/shared/workbenchBar/workbenchBarTooltip";
import { WorkbenchBarActionsProps } from "@editor/components/shared/workbenchBar/types";
import { useIsMobile, useIsPhone } from "@editor/hooks/useIsMobile";
import "@editor/components/shared/WorkbenchBar.css";
import { NotificationBell } from "@editor/components/notifications/NotificationBell";
import { useWorkbenchSave } from "@editor/hooks/useWorkbenchSave";
import { useSaveButton } from "@editor/components/shared/workbenchBar/useSaveButton";

const SECTION_ORDER: WorkbenchBarSection[] = ["top", "middle", "bottom"];

interface ViewOption {
  value: WorkbenchType;
  label: string;
  icon: React.ReactNode;
}

interface WorkbenchBarProps {
  currentView: WorkbenchType;
  setCurrentView: (view: WorkbenchType) => void;
  hasFiles: boolean;
  
  viewerToolbarCollapsed?: boolean;
  
  onCollapseViewerToolbar?: (collapsed: boolean) => void;
}

export default function WorkbenchBar({
  currentView,
  setCurrentView,
  hasFiles,
  viewerToolbarCollapsed = false,
  onCollapseViewerToolbar,
}: WorkbenchBarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const strip = useTitleBarStrip();
  const searchScopes = useEditorSearchScopes();
  const returnRoute = useSyncExternalStore(
    subscribeFilesPageReturnRoute,
    getFilesPageReturnRoute,
    () => null,
  );
  const handleBackToFiles = useCallback(() => {
    if (!returnRoute) return;
    const target = returnRoute.route;
    clearFilesPageReturnRoute();
    navigate(target);
  }, [returnRoute, navigate]);
  const { buttons, actions, allButtonsDisabled, viewFileActions } =
    useWorkbenchBar();
  const { toolPanelMode, leftPanelView, customWorkbenchViews } =
    useToolWorkflow();
  const { selectedTool } = useNavigationState();
  const isCustomView = !isBaseWorkbench(currentView);
  const isViewer = currentView === "viewer";

  const [openView, setOpenView] = useState(currentView);
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setOpenView(currentView), {
        timeout: 400,
      });
      return () => window.cancelIdleCallback?.(id);
    }
    const frame = requestAnimationFrame(() => setOpenView(currentView));
    return () => cancelAnimationFrame(frame);
  }, [currentView]);

  const labelSizeObserver = useMemo(
    () =>
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              const span = entry.target;
              if (span instanceof HTMLElement) {
                span.parentElement?.style.setProperty(
                  "--view-label-w",
                  `${Math.ceil(span.getBoundingClientRect().width)}px`,
                );
              }
            }
          }),
    [],
  );
  useEffect(() => () => labelSizeObserver?.disconnect(), [labelSizeObserver]);
  const measureViewLabel = useCallback(
    (span: HTMLSpanElement | null) => {
      if (!span) return;
      span.parentElement?.style.setProperty(
        "--view-label-w",
        `${Math.ceil(span.getBoundingClientRect().width)}px`,
      );
      labelSizeObserver?.observe(span);
    },
    [labelSizeObserver],
  );
  const disableForFullscreen =
    toolPanelMode === "fullscreen" && leftPanelView === "toolPicker";
  const terminology = useFileActionTerminology();
  const icons = useFileActionIcons();
  const { sharingEnabled } = useSharingEnabled();
  const viewerContext = React.useContext(ViewerContext);
  const isMobile = useIsMobile();
  
  const isPhone = useIsPhone();
  const [mobileToolsExpanded, setMobileToolsExpanded] = useState(false);

  const { selectedFileIds } = useFileSelection();
  const { actions: fileActions } = useFileActions();
  const { files: activeFiles } = useAllFiles();
  const { activeFileId, setActiveFileId } = useViewer();
  const policyFileBadges = usePolicyFileBadges();
  const workbenchSave = useWorkbenchSave();

  const enforcingFileId = workbenchSave.targetIds.find((id) =>
    (policyFileBadges.get(id) ?? []).some((p) => p.enforcing),
  );
  const policyEnforcing = enforcingFileId != null;
  const policyRuns = usePolicyRuns();
  const enforcingRun = policyEnforcing
    ? policyRuns.find(
        (r) =>
          r.fileId === enforcingFileId &&
          (POLICY_IN_FLIGHT_STATUSES as readonly string[]).includes(r.status),
      )
    : undefined;
  const enforcingProgress =
    enforcingRun?.currentStep != null && enforcingRun.stepCount
      ? Math.round((enforcingRun.currentStep / enforcingRun.stepCount) * 100)
      : undefined;
  const totalItems = activeFiles.length;
  const selectedCount = selectedFileIds.length;

  const barRowButtons = useMemo(
    () =>
      buttons.filter((btn) => btn.section === "bar" && (btn.visible ?? true)),
    [buttons],
  );

  const barLeadButtons = useMemo(
    () =>
      buttons.filter(
        (btn) => btn.section === "bar-lead" && (btn.visible ?? true),
      ),
    [buttons],
  );

  const sectionsWithButtons = useMemo(() => {
    return SECTION_ORDER.map((section) => {
      const sectionButtons = buttons.filter(
        (btn) => (btn.section ?? "top") === section && (btn.visible ?? true),
      );
      return { section, buttons: sectionButtons };
    }).filter((entry) => entry.buttons.length > 0);
  }, [buttons]);

  const saveButton = useSaveButton({
    saver: workbenchSave.saver,
    targets: workbenchSave.targetStubs,
    singleFile: currentView === "viewer",
    onSaveLocalCopy: () => void workbenchSave.saveCopy(),
    fileFor: workbenchSave.viewerFileFor,
    getDriveFiles: workbenchSave.filesForDrive,
  });

  const printAccess = usePdfAccess(activeFileId);
  const canPrint =
    pdfAllows(printAccess, PdfPermissionFlag.Print) &&
    pdfAllows(printAccess, PdfPermissionFlag.PrintHighQuality);
  const printDisabledReason =
    printAccess?.encrypted && !canPrint
      ? pdfAllows(printAccess, PdfPermissionFlag.Print)
        ? t(
            "encryptedPdfUnlock.lowQualityPrintUnsupported",
            "This PDF allows low-quality printing only, which this viewer does not support.",
          )
        : t(
            "encryptedPdfUnlock.printRestricted",
            "Printing is restricted. Verify permissions in Manage protection.",
          )
      : undefined;
  const handlePrint = useCallback(() => {
    viewerContext?.printActions?.print?.();
  }, [viewerContext]);

  const handleClose = useCallback(async () => {
    if (viewFileActions?.onClose) {
      viewFileActions.onClose();
    } else if (currentView === "fileEditor" || currentView === "pageEditor") {
      await fileActions.clearAllFiles();
    } else if (currentView === "viewer") {
      const file =
        (activeFileId
          ? activeFiles.find((f) => isHVHFile(f) && f.fileId === activeFileId)
          : null) ?? activeFiles[0];
      const countBeforeRemove = activeFiles.length;
      if (file && isHVHFile(file)) {
        
        const remaining = activeFiles.filter(
          (f) => isHVHFile(f) && f.fileId !== file.fileId,
        );
        const nextFile = remaining.find(isHVHFile) ?? null;
        await fileActions.removeFiles([file.fileId], false);
        if (countBeforeRemove <= 1) {
          setCurrentView("fileEditor");
        } else if (nextFile) {
          setActiveFileId(nextFile.fileId);
        }
      } else if (countBeforeRemove <= 1) {
        setCurrentView("fileEditor");
      }
    }
  }, [
    currentView,
    viewFileActions,
    fileActions,
    activeFiles,
    activeFileId,
    setActiveFileId,
    setCurrentView,
  ]);

  const downloadTooltip = useMemo(() => {
    if (currentView === "viewer") return terminology.download;
    if (selectedCount > 0) return terminology.downloadSelected;
    return terminology.downloadAll;
  }, [currentView, selectedCount, t, terminology]);

  const actionsDisabled =
    totalItems === 0 || allButtonsDisabled || disableForFullscreen;

  const globalActionProps: WorkbenchBarActionsProps = {
    currentView,

    showsFileActions: !isCustomView && currentView !== "myFiles",
    actionsDisabled,
    policyEnforcing,
    downloadLabel: saveButton.label ?? downloadTooltip,
    downloadIconName: saveButton.icon ?? icons.download,
    downloadUnsaved: saveButton.unsaved,
    saveMenu: saveButton.menu,
    onPrint: canPrint ? handlePrint : undefined,
    printDisabledReason,
    onExport: () => void workbenchSave.save(),
    onClose: handleClose,
  };

  const toggleMobileTools = useCallback(
    () => setMobileToolsExpanded((v) => !v),
    [],
  );
  const handleRetractToolbar = useCallback(
    () => onCollapseViewerToolbar?.(true),
    [onCollapseViewerToolbar],
  );

  const renderButton = useCallback(
    (btn: WorkbenchBarButtonConfig) => {
      const action = actions[btn.id];
      const disabled = Boolean(
        btn.disabled || allButtonsDisabled || disableForFullscreen,
      );
      const isActive = Boolean(btn.active);

      const triggerAction = () => {
        if (!disabled) action?.();
      };

      if (btn.render) {
        const context: WorkbenchBarRenderContext = {
          id: btn.id,
          disabled,
          allButtonsDisabled,
          action,
          triggerAction,
          active: isActive,
        };
        return btn.render(context) ?? null;
      }

      if (!btn.icon) return null;

      const ariaLabel =
        btn.ariaLabel ||
        (typeof btn.tooltip === "string" ? btn.tooltip : btn.id);
      const buttonNode = (
        <ActionIcon
          variant={isActive ? "primary" : "quiet"}
          className="workbench-bar-action-icon"
          onClick={triggerAction}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-pressed={isActive ? true : undefined}
          hover={isActive ? true : false}
        >
          {btn.icon}
        </ActionIcon>
      );
      return renderWithTooltip(buttonNode, btn.tooltip);
    },
    [actions, allButtonsDisabled, disableForFullscreen],
  );

  const viewOptions: ViewOption[] = [
    {
      value: "viewer",
      label: t("workbenchBar.viewer", "Viewer"),
      icon: <Icon name="file" size={20} />,
    },
    {
      value: "pageEditor",
      label: t("workbenchBar.pageEditor", "Page Editor"),
      icon: <Icon name="rows-3" size={20} />,
    },
    {
      value: "fileEditor",
      label: t("workbenchBar.activeFiles", "Active Files"),
      icon: <Icon name="folder" size={20} />,
    },
    ...customWorkbenchViews
      .filter((v) => v.data != null)
      .map((v) => ({
        value: v.workbenchId,
        label: v.label,
        icon: v.icon ?? <Icon name="file" size={20} />,
      })),
  ];

  const barRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {

    if (strip.enabled) return;
    const bar = barRef.current;
    if (!bar) return;
    const MIN_SEARCH_WIDTH = 320;
    const measure = () => {
      const viewsEl = bar.querySelector<HTMLElement>(".workbench-bar-views");
      const globalsEl = bar.querySelector<HTMLElement>(
        ".workbench-bar-globals",
      );
      const viewsWidth = viewsEl?.offsetWidth ?? 0;
      const globalsWidth = globalsEl?.offsetWidth ?? 0;

      const available = bar.clientWidth - viewsWidth - globalsWidth - 16 - 16;
      const wrapped = available < MIN_SEARCH_WIDTH;
      bar.dataset.wrapped = String(wrapped);

      const slotEl = bar.querySelector<HTMLElement>(".workbench-bar-search");
      const pillEl = slotEl?.querySelector<HTMLElement>(".super-search");
      const slack = Math.max(
        0,
        ((slotEl?.offsetWidth ?? 0) - (pillEl?.offsetWidth ?? 0)) / 2,
      );
      const centred = (globalsWidth - viewsWidth) / 2;
      const offset = Math.min(slack, Math.max(-slack, centred));
      bar.style.setProperty(
        "--workbench-bar-search-offset",
        wrapped ? "0px" : `${offset}px`,
      );
    };
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    const viewsEl = bar.querySelector<HTMLElement>(".workbench-bar-views");
    const globalsEl = bar.querySelector<HTMLElement>(".workbench-bar-globals");
    if (viewsEl) ro.observe(viewsEl);
    if (globalsEl) ro.observe(globalsEl);
    measure();
    return () => ro.disconnect();
  }, [strip.enabled]);

  const viewsCluster = (
    <div className="workbench-bar-views" data-tour="view-switcher">
      {returnRoute && hasFiles && (
        <>
          <Button
            variant="tertiary"
            className="workbench-bar-view-btn workbench-bar-back-btn"
            onClick={handleBackToFiles}
            aria-label={t(
              returnRoute.label
                ? "filesPage.backToFolder"
                : "filesPage.backToMyFiles",
              returnRoute.label
                ? `Back to ${returnRoute.label}`
                : "Back to File library",
              { folder: returnRoute.label ?? "" },
            )}
            leftSection={<Icon name="arrow-left" size={"1.1rem"} />}
          >
            <span className="workbench-bar-view-label">
              {returnRoute.label
                ? t("filesPage.backToFolder", "Back to {{folder}}", {
                    folder: returnRoute.label,
                  })
                : t("filesPage.backToMyFiles", "Back to File library")}
            </span>
          </Button>
          <div className="workbench-bar-divider" />
        </>
      )}
      {/* Not in the library: it browses files rather than showing one, and the
          rail is what moves between surfaces. */}
      {currentView !== "myFiles" && (hasFiles || isCustomView) && (
        <SegmentedControl<WorkbenchType>
          className="workbench-bar-views"
          size="sm"
          value={currentView}
          onChange={setCurrentView}
          variant="secondary"
          options={viewOptions.map((opt) => ({
            value: opt.value,
            label: (
              <>
                {opt.icon}
                <span
                  className={`workbench-bar-view-label${
                    opt.value === openView ? " is-open" : ""
                  }`}
                >
                  <span ref={measureViewLabel}>{opt.label}</span>
                </span>
              </>
            ),
          }))}
        />
      )}
      {barLeadButtons.map((btn) => {
        const content = renderButton(btn);
        if (!content) return null;
        return (
          <div className="workbench-bar-lead" key={btn.id}>
            <div className="workbench-bar-divider" />
            {content}
          </div>
        );
      })}
    </div>
  );

  const searchCluster = (
    <div className="workbench-bar-search">
      <SuperSearch scopes={searchScopes} />
    </div>
  );

  const toolRow =
    sectionsWithButtons.length > 0 && !(isViewer && viewerToolbarCollapsed) ? (
      <div
        className={`workbench-bar-center${
          isMobile && mobileToolsExpanded
            ? " workbench-bar-center--expanded"
            : ""
        }`}
      >
        <div className="workbench-bar-center-scroll">
          {sectionsWithButtons.map(
            ({ section, buttons: sectionButtons }, idx) => (
              <React.Fragment key={section}>
                {idx > 0 && <div className="workbench-bar-divider" />}
                {sectionButtons.map((btn) => {
                  const content = renderButton(btn);
                  if (!content) return null;
                  return (
                    <div key={btn.id} className="workbench-bar-action-wrapper">
                      {content}
                    </div>
                  );
                })}
              </React.Fragment>
            ),
          )}
        </div>
        <WorkbenchBarToolbarHandle
          isMobile={isMobile}
          expanded={mobileToolsExpanded}
          onToggleExpanded={toggleMobileTools}
          onRetract={
            isViewer && onCollapseViewerToolbar
              ? handleRetractToolbar
              : undefined
          }
        />
      </div>
    ) : null;

  const globalsCluster = (
    <div className="workbench-bar-globals">
      {/* A view's own controls, ahead of the globals every view shares. */}
      {barRowButtons.map((btn) => {
        const content = renderButton(btn);
        if (!content) return null;
        return (
          <div key={btn.id} className="workbench-bar-action-wrapper">
            {content}
          </div>
        );
      })}
      {barRowButtons.length > 0 && (
        <div className="workbench-bar-divider workbench-bar-globals-sep" />
      )}
      {/* Share (viewer only; opens the same modal as My Files "Manage sharing") */}
      {currentView === "viewer" && sharingEnabled && (
        <ViewerShareButton disabled={actionsDisabled} />
      )}

      {isMobile ? (
        <WorkbenchBarMobileActions {...globalActionProps} />
      ) : (
        <WorkbenchBarDesktopActions
          {...globalActionProps}
          enforcingProgress={enforcingProgress}
        />
      )}
      {isPhone && (
        <>
          {/* Last in the globals, so it is the rightmost control. */}
          <div className="workbench-bar-divider workbench-bar-globals-sep" />
          <NotificationBell />
        </>
      )}
    </div>
  );

  if (strip.enabled) {
    return (
      <>
        {strip.viewsSlot && createPortal(viewsCluster, strip.viewsSlot)}
        {strip.globalsSlot && createPortal(globalsCluster, strip.globalsSlot)}
        {toolRow && (
          <div
            ref={barRef}
            className="workbench-bar"
            data-wrapped="false"
            data-portaled="true"
          >
            {toolRow}
          </div>
        )}
      </>
    );
  }

  return (
    <div
      ref={barRef}
      className="workbench-bar"
      data-wrapped="false"
      data-tour="workbench-bar"
    >
      {viewsCluster}
      {searchCluster}
      {toolRow}
      {globalsCluster}
    </div>
  );
}
