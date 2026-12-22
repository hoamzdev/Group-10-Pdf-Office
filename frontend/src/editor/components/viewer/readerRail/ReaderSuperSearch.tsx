import { useCallback, useEffect, useRef, useState } from "react";

import SuperSearch from "@editor/components/shared/superSearch/SuperSearch";
import { openSuperSearch } from "@editor/components/shared/superSearch/openSuperSearch";
import { useEditorSearchScopes } from "@editor/hooks/useSuperSearch";
import "@editor/components/viewer/readerRail/ReaderSuperSearch.css";

export function ReaderSuperSearch() {
  const scopes = useEditorSearchScopes();
  const [open, setOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
      if (!combo || e.code !== "KeyK") return;
      
      if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"]'))
        return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handoff = requestAnimationFrame(() => openSuperSearch());
    return () => cancelAnimationFrame(handoff);
  }, [open]);

  const handleBlur = useCallback((event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    setOpen(false);
  }, []);

  if (!open) return null;

  return (
    <div
      ref={hostRef}
      className="reader-super-search"
      onBlur={handleBlur}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <SuperSearch scopes={scopes} />
    </div>
  );
}

export default ReaderSuperSearch;
