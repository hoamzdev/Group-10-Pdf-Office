import { useMemo } from "react";
import { useNavigationState } from "@editor/contexts/NavigationContext";
import { useToolNavigation } from "@editor/hooks/useToolNavigation";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { useToolRecommendations } from "@editor/hooks/useToolRecommendations";
import { isComingSoonTool } from "@editor/data/toolsTaxonomy";
import { isValidToolId, ToolId } from "@editor/types/toolId";

export interface SuggestedTool {
  id: ToolId;
  title: string;
  icon: React.ReactNode;
  href: string;
  onClick: (e: React.MouseEvent) => void;
}

const FALLBACK_TOOL_IDS: ToolId[] = [
  "compress",
  "convert",
  "merge",
  "split",
  "rotate",
];

const SUGGESTION_COUNT = 4;

const FETCH_LIMIT = 12;

function curatedRank(id: ToolId): number {
  const index = FALLBACK_TOOL_IDS.indexOf(id);
  return index === -1 ? FALLBACK_TOOL_IDS.length : index;
}

function orderRanked(ranked: { toolKey: string; score: number }[]): ToolId[] {
  return ranked
    .filter((entry): entry is { toolKey: ToolId; score: number } =>
      isValidToolId(entry.toolKey),
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        curatedRank(a.toolKey) - curatedRank(b.toolKey) ||
        a.toolKey.localeCompare(b.toolKey),
    )
    .map((entry) => entry.toolKey);
}

export function useSuggestedTools(): SuggestedTool[] {
  const { selectedTool } = useNavigationState();
  const { getToolNavigation } = useToolNavigation();
  const { getSelectedTool, toolAvailability } = useToolWorkflow();
  const { recommendations } = useToolRecommendations(selectedTool, FETCH_LIMIT);

  return useMemo(() => {
    const ordered = [
      ...orderRanked(recommendations ?? []),
      ...FALLBACK_TOOL_IDS,
    ];
    const suggestions: SuggestedTool[] = [];
    const seen = new Set<ToolId>();

    for (const id of ordered) {
      if (id === selectedTool || seen.has(id)) continue;
      const tool = getSelectedTool(id);

      if (!tool || tool.hiddenFromToolList || isComingSoonTool(id, tool))
        continue;
      if (toolAvailability[id]?.available === false) continue;

      seen.add(id);
      suggestions.push({
        id,
        title: tool.name,
        icon: tool.icon,
        ...getToolNavigation(id, tool),
      });
      if (suggestions.length === SUGGESTION_COUNT) break;
    }

    return suggestions;
  }, [
    recommendations,
    selectedTool,
    getToolNavigation,
    getSelectedTool,
    toolAvailability,
  ]);
}
