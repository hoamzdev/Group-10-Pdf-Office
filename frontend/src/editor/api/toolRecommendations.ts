export interface ToolRecommendationDto {
  toolKey: string;
  score: number;
}

export async function fetchToolRecommendations(
  _currentTool: string | null,
  _limit = 6,
): Promise<ToolRecommendationDto[] | null> {
  
  return null;
}

export async function recordToolUsage(
  _toolKey: string,
  _priorChains: string[][] = [],
): Promise<void> {
  // No-op for local pdf_tools backend.
}
