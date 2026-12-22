import { type ToolPanelMode } from "@editor/constants/toolPanel";
import { preferencesService } from "@editor/services/preferencesService";
import { stripBasePath } from "@editor/constants/app";
import { READER_PATH } from "@editor/routes/readerRoute";

export interface ToolWorkflowState {
  
  leftPanelView: "toolPicker" | "toolContent";
  readerMode: boolean;
  toolPanelMode: ToolPanelMode;

  previewFile: File | null;

  searchQuery: string;
}

export type ToolWorkflowAction =
  | {
      type: "SET_LEFT_PANEL_VIEW";
      payload: "toolPicker" | "toolContent";
    }
  | { type: "SET_READER_MODE"; payload: boolean }
  | { type: "SET_TOOL_PANEL_MODE"; payload: ToolPanelMode }
  | { type: "SET_PREVIEW_FILE"; payload: File | null }
  | { type: "SET_SEARCH_QUERY"; payload: string }
  | { type: "RESET_UI_STATE" };

export const baseState: Omit<ToolWorkflowState, "toolPanelMode"> = {
  leftPanelView: "toolPicker",
  readerMode: false,
  previewFile: null,
  searchQuery: "",
};

function startsInReader(): boolean {
  if (typeof window === "undefined") return false;
  return stripBasePath(window.location.pathname).startsWith(READER_PATH);
}

export const createInitialState = (): ToolWorkflowState => ({
  ...baseState,
  readerMode: startsInReader(),
  toolPanelMode: preferencesService.getPreference("defaultToolPanelMode"),
});

export function toolWorkflowReducer(
  state: ToolWorkflowState,
  action: ToolWorkflowAction,
): ToolWorkflowState {
  switch (action.type) {
    case "SET_LEFT_PANEL_VIEW":
      return { ...state, leftPanelView: action.payload };
    case "SET_READER_MODE":
      return { ...state, readerMode: action.payload };
    case "SET_TOOL_PANEL_MODE":
      return { ...state, toolPanelMode: action.payload };
    case "SET_PREVIEW_FILE":
      return { ...state, previewFile: action.payload };
    case "SET_SEARCH_QUERY":
      return { ...state, searchQuery: action.payload };
    case "RESET_UI_STATE":
      return {
        ...baseState,
        toolPanelMode: state.toolPanelMode,
        searchQuery: state.searchQuery,
      };
    default:
      return state;
  }
}
