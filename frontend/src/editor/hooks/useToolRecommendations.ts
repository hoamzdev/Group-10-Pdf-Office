import { useSyncExternalStore } from "react";

import { useQuery } from "@tanstack/react-query";

import {
  fetchToolRecommendations,
  type ToolRecommendationDto,
} from "@editor/api/toolRecommendations";
import { qk } from "@editor/query/keys";
import {
  getCompletionCount,
  subscribeToToolCompletions,
} from "@editor/services/toolUsageTracker";
import { ToolId } from "@editor/types/toolId";

const RECOMMENDATIONS_STALE_TIME = 2 * 60 * 1000;

const NO_CONTEXT = "*";
export const DEFAULT_RECOMMENDATION_LIMIT = 8;

export function useToolRecommendations(
  contextTool: ToolId | null,
  limit: number = DEFAULT_RECOMMENDATION_LIMIT,
): { recommendations: ToolRecommendationDto[] | null } {
  const completions = useSyncExternalStore(
    subscribeToToolCompletions,
    getCompletionCount,
  );

  const { data } = useQuery({
    queryKey: qk.toolRecommendations(
      contextTool ?? NO_CONTEXT,
      limit,
      completions,
    ),
    queryFn: () => fetchToolRecommendations(contextTool, limit),
    staleTime: RECOMMENDATIONS_STALE_TIME,
    retry: false,
  });

  return { recommendations: data && data.length > 0 ? data : null };
}
