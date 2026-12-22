import { useState } from "react";
import { ScrollArea } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import ToolPicker from "@editor/components/tools/ToolPicker";
import SearchResults from "@editor/components/tools/SearchResults";
import ToolRenderer from "@editor/components/tools/ToolRenderer";
import { ToolPanelFooterTarget } from "@editor/components/tools/ToolPanelFooter";
import ToolSearch from "@editor/components/tools/toolPicker/ToolSearch";
import { ToolPanelViewerBar } from "@editor/components/tools/ToolPanelViewerBar";
import { openSuperSearch } from "@editor/components/shared/superSearch/openSuperSearch";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import { ToolId } from "@editor/types/toolId";

interface ToolPanelProps {
  
  allToolsView: boolean;
  
  onShowAllTools: () => void;
  
  onToolSelect?: (id: ToolId) => void;
  
  view?: "toolPicker" | "toolContent";
  
  compact?: boolean;
  
  showSearch?: boolean;
}

export default function ToolPanel({
  allToolsView,
  onShowAllTools,
  onToolSelect,
  compact: compactProp,
  showSearch = false,
  view,
}: ToolPanelProps) {
  const { t } = useTranslation();
  const {
    leftPanelView,
    searchQuery,
    setSearchQuery,
    filteredTools,
    toolRegistry,
    selectedToolKey,
    handleToolSelect,
    setPreviewFile,
  } = useToolWorkflow();
  const selectTool = onToolSelect ?? handleToolSelect;
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);

  const onPicker = (view ?? leftPanelView) === "toolPicker";
  const panelSearch = showSearch && onPicker;
  const searching = searchQuery.trim().length > 0;

  return (
    <>
      {/* Viewer mode tools — annotate, redact, form fill */}
      <ToolPanelViewerBar />

      {panelSearch && (
        <div className="tool-panel__search">
          <ToolSearch
            value={searchQuery}
            onChange={setSearchQuery}
            toolRegistry={toolRegistry}
            mode="filter"
          />
        </div>
      )}

      {searching && (allToolsView || panelSearch) ? (
        <div className="flex-1 flex flex-col overflow-y-auto">
          <SearchResults
            filteredTools={filteredTools}
            onSelect={(id) => selectTool(id as ToolId)}
            searchQuery={searchQuery}
          />
        </div>
      ) : onPicker ? (
        <div className="flex-1 flex flex-col overflow-auto">
          <ToolPicker
            selectedToolKey={selectedToolKey}
            onSelect={(id) => selectTool(id as ToolId)}
            filteredTools={filteredTools}
            isSearching={searching}
            compact={compactProp ?? !allToolsView}
            onShowAllTools={onShowAllTools}
            header={
              !showSearch && (
                <div className="tool-panel__list-header">
                  <span className="tool-panel__list-title">
                    {t("toolPanel.toolsHeader", "PDF Tools")}
                  </span>
                  <ActionIcon
                    variant="quiet"
                    accent="neutral"
                    size="sm"
                    onClick={() => openSuperSearch(["tools"])}
                    title={t("toolPanel.searchTools", "Search tools")}
                    aria-label={t("toolPanel.searchTools", "Search tools")}
                    data-testid="tool-panel-search"
                  >
                    <Icon name="search" size="1rem" />
                  </ActionIcon>
                </div>
              )
            }
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          <div className="flex-1 min-h-0 overflow-hidden">
            <ScrollArea h="100%">
              {selectedToolKey ? (
                <ToolPanelFooterTarget value={footer}>
                  <ToolRenderer
                    selectedToolKey={selectedToolKey}
                    onPreviewFile={setPreviewFile}
                  />
                </ToolPanelFooterTarget>
              ) : (
                <div className="tool-panel__placeholder">
                  {t("toolPanel.placeholder", "Choose a tool to get started")}
                </div>
              )}
            </ScrollArea>
          </div>
          <div ref={setFooter} className="tool-panel__footer" />
        </div>
      )}
    </>
  );
}
