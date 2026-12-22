import { useCallback } from "react";
import { ToolRegistryEntry, getToolUrlPath } from "@editor/data/toolsTaxonomy";
import { useToolWorkflowActions } from "@editor/contexts/ToolWorkflowContext";
import { handleUnlessSpecialClick } from "@editor/utils/clickHandlers";
import { ToolId } from "@editor/types/toolId";

export interface ToolNavigationProps {
  
  href: string;
  
  onClick: (e: React.MouseEvent) => void;
}

export function useToolNavigation(): {
  getToolNavigation: (
    toolId: string,
    tool: ToolRegistryEntry,
  ) => ToolNavigationProps;
} {
  const { handleToolSelect } = useToolWorkflowActions();

  const getToolNavigation = useCallback(
    (toolId: string, tool: ToolRegistryEntry): ToolNavigationProps => {
      
      const path = getToolUrlPath(toolId);
      const href = path;

      const onClick = (e: React.MouseEvent) => {
        handleUnlessSpecialClick(e, () => {
          
          if (tool.link) {
            window.open(tool.link, "_blank", "noopener,noreferrer");
            return;
          }

          handleToolSelect(toolId as ToolId);
        });
      };

      return { href, onClick };
    },
    [handleToolSelect],
  );

  return { getToolNavigation };
}
