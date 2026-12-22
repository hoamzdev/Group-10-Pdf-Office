import { SidebarRefs, SidebarState, SidebarInfo } from "@editor/types/sidebar";

export function getSidebarInfo(
  refs: SidebarRefs,
  state: SidebarState,
): SidebarInfo {
  const { quickAccessRef, toolPanelRef } = refs;
  const { readerMode } = state;

  const isToolPanelActive = !readerMode;

  let rect: DOMRect | null = null;

  if (isToolPanelActive && toolPanelRef.current) {
    
    rect = toolPanelRef.current.getBoundingClientRect();
  } else if (quickAccessRef.current) {

    rect = quickAccessRef.current.getBoundingClientRect();
  }

  return {
    rect,
    isToolPanelActive,
    sidebarState: state,
  };
}
