

import { WorkbenchType } from "@editor/types/workbench";
import { ToolId } from "@editor/types/toolId";

export interface NavigationState {
  workbench: WorkbenchType;
  selectedTool: ToolId | null;
}

export interface ToolRoute {
  workbench: WorkbenchType;
  toolId: ToolId | null;
}
