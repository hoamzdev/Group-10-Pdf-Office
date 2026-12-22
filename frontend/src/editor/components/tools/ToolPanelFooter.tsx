import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

const ToolPanelFooterContext = createContext<HTMLElement | null>(null);

export const ToolPanelFooterTarget = ToolPanelFooterContext.Provider;

export function ToolPanelFooter({ children }: { children: ReactNode }) {
  const target = useContext(ToolPanelFooterContext);
  return target ? createPortal(children, target) : <>{children}</>;
}
