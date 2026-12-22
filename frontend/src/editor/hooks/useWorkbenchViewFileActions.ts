import { useEffect } from "react";
import { useWorkbenchBar } from "@editor/contexts/WorkbenchBarContext";
import { WorkbenchViewFileActions } from "@editor/types/workbenchBar";

export function useWorkbenchViewFileActions(actions: WorkbenchViewFileActions) {
  const { setViewFileActions } = useWorkbenchBar();
  useEffect(() => {
    setViewFileActions(actions);
    return () => setViewFileActions(null);
  }, [actions, setViewFileActions]);
}
