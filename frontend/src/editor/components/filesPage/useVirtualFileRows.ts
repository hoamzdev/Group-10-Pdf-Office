import { useCallback, useEffect, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

const OVERSCAN = 3;

function useColumnCount(el: HTMLElement | null): number {
  const [columns, setColumns] = useState(1);
  useEffect(() => {
    if (!el) return;
    const read = () => {
      const template = getComputedStyle(el).gridTemplateColumns;
      const n =
        template === "none" ? 1 : template.split(" ").filter(Boolean).length;
      setColumns(Math.max(1, n));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return columns;
}

function useScrollParent(el: HTMLElement | null): HTMLElement | null {
  const [parent, setParent] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setParent(
      el?.closest<HTMLElement>(".files-page-list, .files-page-content") ?? null,
    );
  }, [el]);
  return parent;
}

interface VirtualFileRows {
  
  range: { start: number; end: number };
  
  padTop: number;
  padBottom: number;
  columns: number;
  setContainer: (el: HTMLDivElement | null) => void;
}

export function useVirtualFileRows(
  itemCount: number,
  rowHeightEstimate: number,
  isGrid: boolean,
): VirtualFileRows {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const scrollParent = useScrollParent(container);
  const measuredColumns = useColumnCount(isGrid ? container : null);
  const columns = isGrid ? measuredColumns : 1;
  const rowCount = Math.ceil(itemCount / columns);

  const getScrollElement = useCallback(() => scrollParent, [scrollParent]);
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement,
    estimateSize: () => rowHeightEstimate,
    overscan: OVERSCAN,
  });

  const rows = virtualizer.getVirtualItems();
  const active = Boolean(scrollParent) && rows.length > 0;

  if (!active) {
    return {
      range: { start: 0, end: itemCount },
      padTop: 0,
      padBottom: 0,
      columns,
      setContainer,
    };
  }

  const first = rows[0];
  const last = rows[rows.length - 1];
  return {
    range: {
      start: first.index * columns,
      end: Math.min((last.index + 1) * columns, itemCount),
    },
    padTop: first.start,
    padBottom: Math.max(0, virtualizer.getTotalSize() - last.end),
    columns,
    setContainer,
  };
}

let rootFontSizePx = 0;

export function rowHeightPx(isGrid: boolean): number {
  if (rootFontSizePx === 0) {
    rootFontSizePx =
      parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  }
  return isGrid ? 14 * rootFontSizePx : 3 * rootFontSizePx;
}
