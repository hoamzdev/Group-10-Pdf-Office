import type { IconName } from "@editor/ui/Icon";

import type { HVHFileStub } from "@editor/types/fileContext";

export interface FileSidebarGroup {
  
  id: string;
  
  label: string;
  
  icon?: IconName;
  
  color?: string;
  
  stubs: HVHFileStub[];
  
  defaultExpanded: boolean;
}

export function useFileSidebarGroups(
  _stubs: HVHFileStub[],
): FileSidebarGroup[] | null {
  return null;
}

export function FileSidebarGroupControls(_props: {
  stubs: HVHFileStub[];
}) {
  return null;
}
