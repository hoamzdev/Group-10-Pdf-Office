import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  TitleBarStripContext,
  type TitleBarStripSlots,
} from "@editor/contexts/TitleBarStripContext";
import { TitleBarStrip } from "@editor/components/layout/TitleBarStrip";
import styles from "@editor/components/layout/TitleBarStrip.module.css";

export function TitleBarChrome({ children }: { children: ReactNode }) {
  const [viewsSlot, setViewsSlot] = useState<HTMLElement | null>(null);
  const [globalsSlot, setGlobalsSlot] = useState<HTMLElement | null>(null);

  const value = useMemo<TitleBarStripSlots>(
    () => ({ enabled: true, viewsSlot, searchSlot: null, globalsSlot }),
    [viewsSlot, globalsSlot],
  );

  const setViews = useCallback((el: HTMLDivElement | null) => {
    setViewsSlot(el);
  }, []);
  const setGlobals = useCallback((el: HTMLDivElement | null) => {
    setGlobalsSlot(el);
  }, []);

  return (
    <TitleBarStripContext.Provider value={value}>
      <div className={styles.column}>
        <TitleBarStrip>
          <div ref={setViews} className={styles.viewsSlot} />
          <div ref={setGlobals} className={styles.globalsSlot} />
        </TitleBarStrip>
        {children}
      </div>
    </TitleBarStripContext.Provider>
  );
}
