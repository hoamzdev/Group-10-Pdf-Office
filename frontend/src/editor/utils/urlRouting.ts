

import { ToolRoute } from "@editor/types/navigation";
import { ToolId, isValidToolId } from "@editor/types/toolId";
import { getDefaultWorkbench } from "@editor/types/workbench";
import {
  ToolRegistry,
  getToolWorkbench,
  getToolUrlPath,
} from "@editor/data/toolsTaxonomy";
import { URL_TO_TOOL_MAP } from "@editor/utils/urlMapping";
import { EDITOR_BASENAME } from "@editor/routes/editorBasename";

export interface RouteLocation {
  pathname: string;
  search: string;
}

export function parseToolRoute(
  registry: ToolRegistry,
  location: RouteLocation,
): ToolRoute {
  const path = location.pathname;
  const searchParams = new URLSearchParams(location.search);

  const mappedToolId = URL_TO_TOOL_MAP[path];
  if (
    mappedToolId &&
    registry[mappedToolId] &&
    !registry[mappedToolId].hiddenFromToolList
  ) {
    const tool = registry[mappedToolId];
    return {
      workbench: getToolWorkbench(tool),
      toolId: mappedToolId,
    };
  }

  for (const [toolId, tool] of Object.entries(registry)) {
    if (tool?.hiddenFromToolList) continue;
    const toolUrlPath = getToolUrlPath(toolId);
    if (path === toolUrlPath && isValidToolId(toolId)) {
      return {
        workbench: getToolWorkbench(tool),
        toolId,
      };
    }
  }

  const toolParam = searchParams.get("tool");
  if (
    toolParam &&
    isValidToolId(toolParam) &&
    registry[toolParam] &&
    !registry[toolParam].hiddenFromToolList
  ) {
    const tool = registry[toolParam];
    return {
      workbench: getToolWorkbench(tool),
      toolId: toolParam,
    };
  }

  return {
    workbench: getDefaultWorkbench(),
    toolId: null,
  };
}

function routeTarget(path: string, from: RouteLocation): string | null {
  const searchParams = new URLSearchParams(from.search);
  
  searchParams.delete("tool");
  const queryString = searchParams.toString();
  const search = queryString ? `?${queryString}` : "";

  if (from.pathname === path && from.search === search) return null;
  return `${path}${search}`;
}

export function toolRoute(
  toolId: ToolId,
  registry: ToolRegistry,
  from: RouteLocation,
): string | null {
  if (!registry[toolId]) {
    console.warn(`Tool ${toolId} not found in registry`);
    return null;
  }
  return routeTarget(getToolUrlPath(toolId), from);
}

export function editorHomeRoute(from: RouteLocation): string | null {
  return routeTarget(EDITOR_BASENAME, from);
}

export function getToolDisplayName(
  toolId: ToolId,
  registry: ToolRegistry,
): string {
  const tool = registry[toolId];
  return tool ? tool.name : toolId;
}
