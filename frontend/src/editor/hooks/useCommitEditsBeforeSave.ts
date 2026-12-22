import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import { hasUnsavedWork } from "@editor/services/unsavedWork";

export function useCommitEditsBeforeSave(
  save: () => Promise<void> | void,
  { commitEdits = true }: { commitEdits?: boolean } = {},
): () => Promise<void> {
  const {
    actions: { navigationWarningHandlersRef },
  } = useNavigationActions();
  const saveRef = useRef(save);
  saveRef.current = save;
  const [savesQueued, setSavesQueued] = useState(0);
  const savesRun = useRef(0);

  useEffect(() => {
    if (savesQueued === savesRun.current) return;
    savesRun.current = savesQueued;
    void saveRef.current();
  }, [savesQueued]);

  return useCallback(async () => {
    const commit = navigationWarningHandlersRef.current?.onApplyAndContinue;
    if (!commitEdits || !commit || !hasUnsavedWork()) {
      await saveRef.current();
      return;
    }
    try {
      await commit();
    } catch {
      return; 
    }
    setSavesQueued((count) => count + 1);
  }, [commitEdits, navigationWarningHandlersRef]);
}
