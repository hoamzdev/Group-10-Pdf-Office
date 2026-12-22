import { useRef, useState } from "react";
import { Transition, useDirection } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import { useSidebarContext } from "@editor/contexts/SidebarContext";
import { useIsMobile } from "@editor/hooks/useIsMobile";
import ToolPanel from "@editor/components/tools/ToolPanel";
import { usePoliciesEnabled } from "@editor/components/policies";
import { EditorPipelinesPanel } from "@editor/components/policies";
import { ToolIcon } from "@editor/components/shared/ToolIcon";
import { ToolPanelHeader } from "@editor/components/shared/ToolPanelHeader";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import { ToolId } from "@editor/types/toolId";
import type { ToolRegistryEntry } from "@editor/data/toolsTaxonomy";
import {
  FullscreenToolPanel,
  useIsFullscreenExpanded,
} from "@editor/components/tools/FullscreenToolPanel";
import { useToolPanelGeometry } from "@editor/hooks/tools/useToolPanelGeometry";
import { useToolPanelWidth } from "@editor/hooks/useToolPanelSize";
import "@editor/components/tools/ToolPanel.css";

export interface RightSidebarProps {
  
  customWidth?: number | null;
  
  isResizing?: boolean;
}

export default function RightSidebar({
  customWidth = null,
  isResizing = false,
}: RightSidebarProps = {}) {
  const { t } = useTranslation();
  const { sidebarRefs } = useSidebarContext();
  const { toolPanelRef, quickAccessRef } = sidebarRefs;
  const isMobile = useIsMobile();
  const policiesEnabled = usePoliciesEnabled();

  const {
    leftPanelView,
    toolRegistry,
    setSearchQuery,
    selectedToolKey,
    handleToolSelect,
    handleBackToTools,
  } = useToolWorkflow();

  const fullscreenExpanded = useIsFullscreenExpanded();
  const fullscreenGeometry = useToolPanelGeometry({
    enabled: fullscreenExpanded,
    toolPanelRef,
    quickAccessRef,
  });

  const [allToolsView, setAllToolsView] = useState(false);

  const handleShowAllTools = () => setAllToolsView(true);

  const handleBackToDefault = () => {
    setAllToolsView(false);
    setSearchQuery("");
  };

  const inToolView = leftPanelView !== "toolPicker";

  const activeTool: ToolRegistryEntry | null =
    inToolView && selectedToolKey
      ? (toolRegistry[selectedToolKey] ?? null)
      : null;

  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const toolLayerMounted = inToolView && !closing;
  
  const [toolLayerCovers, setToolLayerCovers] = useState(toolLayerMounted);
  if (toolLayerCovers && !toolLayerMounted) setToolLayerCovers(false);
  const { actions: navigationActions } = useNavigationActions();

  const handleClose = () => {
    navigationActions.requestNavigation(() => {
      closingRef.current = true;
      setClosing(true);
    });
  };
  const handleToolLayerExited = () => {
    if (!closingRef.current) return;
    closingRef.current = false;
    setClosing(false);
    handleBackToTools();
  };
  const handlePickerSelect = (id: ToolId) => {
    closingRef.current = false;
    setClosing(false);
    handleToolSelect(id);
  };
  const { dir } = useDirection();
  const reduceMotion = useReducedMotion();
  const slideFromTrailingEdge = {
    in: { transform: "translateX(0)" },
    out: {
      transform: dir === "rtl" ? "translateX(-100%)" : "translateX(100%)",
    },
    transitionProperty: "transform",
  };

  const expandedWidth = useToolPanelWidth();
  const resolvedWidth = isMobile
    ? "100%"
    : customWidth != null
      ? `${customWidth}px`
      : expandedWidth;

  return (
    <div
      ref={toolPanelRef}
      data-sidebar="tool-panel"
      data-tour={fullscreenExpanded ? undefined : "tool-panel"}
      className={`tool-panel flex flex-col ${fullscreenExpanded ? "tool-panel--fullscreen-active" : "overflow-hidden"} ${isMobile || fullscreenExpanded ? "border-l border-[var(--c-border-subtle)]" : "tool-panel--floating"} ${isResizing ? "tool-panel--resizing" : "transition-all duration-300 ease-out"} ${isMobile ? "h-full border-r-0" : fullscreenExpanded ? "h-screen" : ""} ${fullscreenExpanded ? "tool-panel--fullscreen" : ""}`}
      style={{
        width: resolvedWidth,
        flexShrink: isMobile ? undefined : 0,
        padding: "0",
      }}
    >
      {!fullscreenExpanded && (
        <div
          style={{
            opacity: 1,
            transition: "opacity 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
            height: "100%",

            width: "100%",
            minWidth: 0,
            maxWidth: isMobile ? "44rem" : undefined,
            marginInline: isMobile ? "auto" : undefined,
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            position: "relative",
          }}
        >
          <>
            {policiesEnabled && <EditorPipelinesPanel />}
            <div className="tool-panel__stage">
              {!toolLayerCovers && (
                <div
                  className="tool-panel__picker-layer"
                  inert={toolLayerMounted}
                >
                  {allToolsView && (
                    <div className="tool-panel__compact-header">
                      <span className="tool-panel__compact-title">
                        {t("toolPanel.pdfTools", "PDF Tools")}
                      </span>
                      <div className="tool-panel__compact-header-actions">
                        <ActionIcon
                          variant="tertiary"
                          size="md"
                          shape="circle"
                          onClick={handleBackToDefault}
                          aria-label={t("toolPanel.goBack", "Go back")}
                          className="tool-panel__expand-btn"
                        >
                          <Icon name="x" size={"1.1rem"} />
                        </ActionIcon>
                      </div>
                    </div>
                  )}
                  <ToolPanel
                    view="toolPicker"
                    allToolsView={allToolsView}
                    onShowAllTools={handleShowAllTools}
                    onToolSelect={handlePickerSelect}
                    compact={false}
                    
                    showSearch={isMobile}
                  />
                </div>
              )}
              <Transition
                mounted={toolLayerMounted}
                transition={slideFromTrailingEdge}
                onEntered={() => setToolLayerCovers(true)}
                onExited={handleToolLayerExited}
                duration={reduceMotion ? 0 : 220}
                timingFunction="ease"
              >
                {(styles) => (
                  <div className="tool-panel__tool-layer" style={styles}>
                    {activeTool && (
                      <ToolPanelHeader
                        icon={
                          <ToolIcon
                            icon={activeTool.icon}
                            marginRight="0"
                            color="currentColor"
                          />
                        }
                        title={activeTool.name}
                        onClose={handleClose}
                        closeLabel={t(
                          "toolPanel.backToAllTools",
                          "Back to all tools",
                        )}
                      />
                    )}
                    <ToolPanel
                      view="toolContent"
                      allToolsView={false}
                      onShowAllTools={handleShowAllTools}
                    />
                  </div>
                )}
              </Transition>
            </div>
          </>
        </div>
      )}

      <FullscreenToolPanel geometry={fullscreenGeometry} />
    </div>
  );
}
