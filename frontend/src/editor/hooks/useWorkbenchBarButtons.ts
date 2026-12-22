import { useEffect, useMemo } from "react";
import { useWorkbenchBar } from "@editor/contexts/WorkbenchBarContext";
import {
  WorkbenchBarAction,
  WorkbenchBarButtonConfig,
} from "@editor/types/workbenchBar";

export interface WorkbenchBarButtonWithAction extends WorkbenchBarButtonConfig {
  onClick?: WorkbenchBarAction;
}

export function useWorkbenchBarButtons(
  buttons: readonly WorkbenchBarButtonWithAction[],
) {
  const { registerButtons, unregisterButtons, setAction } = useWorkbenchBar();

  const configs: WorkbenchBarButtonConfig[] = useMemo(
    () => buttons.map(({ onClick, ...cfg }) => cfg),
    [buttons],
  );
  const ids: string[] = useMemo(() => buttons.map((b) => b.id), [buttons]);

  useEffect(() => {
    if (!buttons || buttons.length === 0) return;

    if (process.env.NODE_ENV === "development") {
      const idSet = new Set<string>();
      buttons.forEach((b) => {
        if (!b.onClick && !b.render)
          console.warn("[WorkbenchBar] Missing onClick/render for id:", b.id);
        if (idSet.has(b.id))
          console.warn("[WorkbenchBar] Duplicate id in buttons array:", b.id);
        idSet.add(b.id);
      });
    }

    registerButtons(configs);

    buttons.forEach(({ id, onClick }) => setAction(id, onClick));

    return () => unregisterButtons(ids);
  }, [registerButtons, unregisterButtons, setAction, configs, ids, buttons]);
}
