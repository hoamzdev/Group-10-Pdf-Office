import { useEffect, useSyncExternalStore } from "react";

export type ToolPanelSize = "sm" | "md" | "lg";

export const TOOL_PANEL_WIDTHS: Record<ToolPanelSize, string> = {
  sm: "18.5rem",
  md: "23rem",
  lg: "28rem",
};

export const TOOL_PANEL_WIDTH_PX: Record<ToolPanelSize, number> = {
  sm: 296,
  md: 368,
  lg: 448,
};

let currentSize: ToolPanelSize = "sm";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setToolPanelSize(size: ToolPanelSize): void {
  if (size === currentSize) return;
  currentSize = size;
  listeners.forEach((listener) => listener());
}

export function useToolPanelSize(size: ToolPanelSize): void {
  useEffect(() => {
    setToolPanelSize(size);
    return () => setToolPanelSize("sm");
  }, [size]);
}

export function useToolPanelWidth(): string {
  return TOOL_PANEL_WIDTHS[useSyncExternalStore(subscribe, () => currentSize)];
}

export function useToolPanelDefaultWidthPx(): number {
  return TOOL_PANEL_WIDTH_PX[
    useSyncExternalStore(subscribe, () => currentSize)
  ];
}
