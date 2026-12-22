import { createContext, useContext } from "react";

interface ToolActionsContextValue {
  
  onEndpointUnavailableClick?: () => void;
}

export const ToolActionsContext = createContext<ToolActionsContextValue>({});

export function useToolActions(): ToolActionsContextValue {
  return useContext(ToolActionsContext);
}
