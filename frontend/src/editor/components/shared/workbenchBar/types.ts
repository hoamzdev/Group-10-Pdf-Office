import type { IconName } from "@editor/ui/Icon";
import { WorkbenchType } from "@editor/types/workbench";
import type { SaveMenuItem } from "@editor/services/saveTargets";

export interface WorkbenchBarActionsProps {
  currentView: WorkbenchType;

  showsFileActions: boolean;
  
  actionsDisabled: boolean;
  
  policyEnforcing: boolean;
  
  downloadLabel: string;
  downloadIconName: IconName;
  
  downloadUnsaved?: boolean;
  
  saveMenu?: SaveMenuItem[];
  onPrint?: () => void;
  printDisabledReason?: string;
  onExport: () => void;
  onClose: () => void;
}
