import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  restorePosition,
  transformPosition,
  transformSize,
  type Rotation,
  type Size,
} from "@embedpdf/models";
import { useViewer } from "@editor/contexts/ViewerContext";
import type {
  MeasureScale,
  Measurement,
  PageMeasureScales,
  PagePoint,
} from "@editor/utils/measurementTypes";
import { validateMeasurement } from "@editor/utils/measurementUtils";
import type { ScaleCalibrationMeasurement } from "@editor/components/viewer/ScaleCalibrationDialog";
import {
  RulerMeasurementLayer,
  type RulerLabelVisibilityMode,
  type RulerRenderedMeasurement,
} from "@editor/components/viewer/RulerMeasurementLayer";

interface Point {
  x: number;
  y: number;
}

let rulerMeasurementIdCounter = 0;

function createRulerMeasurementId(): string {
  rulerMeasurementIdCounter += 1;
  return `ruler-${Date.now().toString(36)}-${rulerMeasurementIdCounter.toString(36)}`;
}

export interface RulerOverlayHandle {
  clearAll: (silent?: boolean) => void;
  getMeasurements: () => Measurement[];
  setMeasurements: (measurements: Measurement[]) => void;
  
  restoreMeasurements: (measurements: Measurement[]) => void;
  
  onMeasurementsChange: (
    callback: (measurements: Measurement[]) => void,
  ) => () => void;
}

interface RulerOverlayProps {
  containerRef: React.RefObject<HTMLElement | null>;
  isActive: boolean;
  pageMeasureScales?: PageMeasureScales | null;
  customScale?: MeasureScale | null;
  isCalibrationActive?: boolean;
  onCalibrationMeasure?: (measurement: ScaleCalibrationMeasurement) => void;
}

function dist(a: Point, b: Point): number {
  return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
}

function normalizeRotation(rotation: number | null | undefined): Rotation {
  const value =
    typeof rotation === "number" && Number.isFinite(rotation) ? rotation : 0;
  return ((Math.round(value) % 4) + 4) % 4;
}

function getPageRotation(pageEl: HTMLElement): Rotation {
  return normalizeRotation(Number(pageEl.dataset.pageRotation));
}

function getEffectivePageRotation(
  pageEl: HTMLElement,
  documentRotation: Rotation,
): Rotation {
  return normalizeRotation(getPageRotation(pageEl) + documentRotation);
}

function getPageNaturalSize(
  pageEl: HTMLElement,
  pageRect: DOMRect,
  zoom: number,
  rotation: Rotation,
): Size {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const dataWidth = Number(pageEl.dataset.pageWidth);
  const dataHeight = Number(pageEl.dataset.pageHeight);

  if (
    Number.isFinite(dataWidth) &&
    dataWidth > 0 &&
    Number.isFinite(dataHeight) &&
    dataHeight > 0
  ) {
    return {
      width: dataWidth / safeZoom,
      height: dataHeight / safeZoom,
    };
  }

  const visualWidth = pageRect.width / safeZoom;
  const visualHeight = pageRect.height / safeZoom;
  return rotation % 2 === 0
    ? { width: visualWidth, height: visualHeight }
    : { width: visualHeight, height: visualWidth };
}

function clampToPage(point: Point, pageSize: Size): Point {
  return {
    x: Math.max(0, Math.min(pageSize.width, point.x)),
    y: Math.max(0, Math.min(pageSize.height, point.y)),
  };
}

function clientPointToPagePoint(
  pageEl: HTMLElement,
  clientX: number,
  clientY: number,
  zoom: number,
  rotation: Rotation,
): Point {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const pageRect = pageEl.getBoundingClientRect();
  const pageSize = getPageNaturalSize(pageEl, pageRect, safeZoom, rotation);
  const rotatedDisplaySize = transformSize(pageSize, rotation, safeZoom);
  const displayPoint = {
    x: clientX - pageRect.left,
    y: clientY - pageRect.top,
  };

  return clampToPage(
    restorePosition(rotatedDisplaySize, displayPoint, rotation, safeZoom),
    pageSize,
  );
}

function pagePointToDisplayPoint(
  pageEl: HTMLElement,
  pageRect: DOMRect,
  point: Point,
  zoom: number,
  rotation: Rotation,
): Point {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const pageSize = getPageNaturalSize(pageEl, pageRect, safeZoom, rotation);
  return transformPosition(pageSize, point, rotation, safeZoom);
}

function pickScale(
  start: PagePoint,
  end: PagePoint,
  pageMeasureScales: PageMeasureScales | null | undefined,
  customScale?: MeasureScale | null,
): MeasureScale | null {
  
  if (start.pageIndex !== end.pageIndex) return null;

  if (customScale) return customScale;

  if (!pageMeasureScales) return null;
  const info = pageMeasureScales.get(start.pageIndex);
  if (!info?.viewports.length) return null;

  const mx = (start.x + end.x) / 2;
  
  const my = info.pageHeight - (start.y + end.y) / 2;

  let fallbackScale: MeasureScale | null = null;

  for (const { bbox, scale } of info.viewports) {
    if (!bbox) {
      fallbackScale ??= scale;
      continue;
    }

    const [x0, y0, x1, y1] = bbox;
    if (
      mx >= Math.min(x0, x1) &&
      mx <= Math.max(x0, x1) &&
      my >= Math.min(y0, y1) &&
      my <= Math.max(y0, y1)
    ) {
      return scale;
    }
  }
  return fallbackScale;
}

function findScrollEl(root: HTMLElement): HTMLElement | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const el = node as HTMLElement;
    if (el === root) continue;
    const { overflow, overflowY, overflowX } = window.getComputedStyle(el);
    if (
      [overflow, overflowY, overflowX].some(
        (v) => v === "auto" || v === "scroll",
      )
    ) {
      return el;
    }
  }
  return null;
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.closest("input, textarea, select") !== null
  );
}

function findPageAtClientPoint(
  container: HTMLElement,
  clientX: number,
  clientY: number,
): HTMLElement | null {
  const elementsAtPoint = document.elementsFromPoint(clientX, clientY);

  for (const element of elementsAtPoint) {
    const pageEl = element.closest?.("[data-page-index]");
    if (pageEl instanceof HTMLElement && container.contains(pageEl)) {
      return pageEl;
    }
  }

  return null;
}

function nearestPageDocPt(
  cursor: Point,
  container: HTMLElement,
  zoom: number,
  documentRotation: Rotation,
  pageIndex: number,
): { screenPt: Point; docPt: PagePoint } | null {
  const pageEl = container.querySelector(
    `[data-page-index="${pageIndex}"]`,
  ) as HTMLElement | null;
  if (!pageEl) return null;

  const cr = container.getBoundingClientRect();
  const r = pageEl.getBoundingClientRect();
  const effectiveRotation = getEffectivePageRotation(pageEl, documentRotation);

  const left = r.left - cr.left;
  const top = r.top - cr.top;
  const right = r.right - cr.left;
  const bottom = r.bottom - cr.top;

  const cx = Math.max(left, Math.min(right, cursor.x));
  const cy = Math.max(top, Math.min(bottom, cursor.y));
  const docPoint = clientPointToPagePoint(
    pageEl,
    cr.left + cx,
    cr.top + cy,
    zoom,
    effectiveRotation,
  );

  return {
    screenPt: { x: cx, y: cy },
    docPt: {
      pageIndex,
      x: docPoint.x,
      y: docPoint.y,
    },
  };
}

export const RulerOverlay = React.forwardRef<
  RulerOverlayHandle,
  RulerOverlayProps
>(function RulerOverlayImpl(
  {
    containerRef,
    isActive,
    pageMeasureScales,
    customScale,
    isCalibrationActive = false,
    onCalibrationMeasure,
  }: RulerOverlayProps,
  ref,
) {
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [firstPt, setFirstPt] = useState<PagePoint | null>(null);
  
  const [cursorS, setCursorS] = useState<Point | null>(null);
  
  const [cursorDoc, setCursorDoc] = useState<PagePoint | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [labelVisibilityMode, setLabelVisibilityMode] =
    useState<RulerLabelVisibilityMode>("hideSmall");
  const [isDrawThroughActive, setIsDrawThroughActive] = useState(false);

  const measurementsListenersRef = useRef<
    Set<(measurements: Measurement[]) => void>
  >(new Set());
  const measurementsRef = useRef<Measurement[]>(measurements);

  const [, setScrollVersion] = useState(0);

  const scrollElRef = useRef<HTMLElement | null>(null);
  const scrollCleanupRef = useRef<(() => void) | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const rulerPageContentRef = useRef<SVGGElement | null>(null);
  const renderedScrollRef = useRef({ left: 0, top: 0 });
  const isActiveRef = useRef(isActive);
  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  const firstPtRef = useRef<PagePoint | null>(null);
  useEffect(() => {
    firstPtRef.current = firstPt;
  }, [firstPt]);

  const cursorDocRef = useRef<PagePoint | null>(null);
  const wasCalibrationActiveRef = useRef(isCalibrationActive);
  const drawThroughActiveRef = useRef(false);

  const setDrawThroughMode = useCallback((isEnabled: boolean) => {
    drawThroughActiveRef.current = isEnabled;
    setIsDrawThroughActive(isEnabled);

    if (isEnabled) {
      setHoveredId(null);
    }
  }, []);

  const cycleLabelVisibilityMode = useCallback(() => {
    setLabelVisibilityMode((currentMode) => {
      if (currentMode === "hideSmall") {
        return "showAll";
      }

      if (currentMode === "showAll") {
        return "hideAll";
      }

      return "hideSmall";
    });
  }, []);

  const notifyMeasurementsChange = useCallback(
    (nextMeasurements: Measurement[]) => {
      measurementsListenersRef.current.forEach((listener) =>
        listener(nextMeasurements),
      );
    },
    [],
  );

  const replaceMeasurements = useCallback(
    (nextMeasurements: Measurement[], notify = false) => {
      measurementsRef.current = nextMeasurements;
      setMeasurements(nextMeasurements);
      if (notify) {
        notifyMeasurementsChange(nextMeasurements);
      }
    },
    [notifyMeasurementsChange],
  );

  const updateMeasurements = useCallback(
    (
      updater: (currentMeasurements: Measurement[]) => Measurement[],
      notify = false,
    ) => {
      replaceMeasurements(updater(measurementsRef.current), notify);
    },
    [replaceMeasurements],
  );

  const viewer = useViewer();
  const { registerImmediateRotationUpdate, registerImmediateZoomUpdate } =
    viewer;

  const [zoom, setZoom] = useState<number>(() => {
    try {
      return viewer.getZoomState().zoomPercent / 100;
    } catch {
      return 1.4;
    }
  });

  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const [rotation, setRotation] = useState<Rotation>(() => {
    try {
      return normalizeRotation(viewer.getRotationState().rotation);
    } catch {
      return normalizeRotation(0);
    }
  });

  const rotationRef = useRef<Rotation>(rotation);
  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  useEffect(() => {
    return registerImmediateZoomUpdate((pct) => {
      const newZoom = pct / 100;
      zoomRef.current = newZoom; 
      setZoom(newZoom);

      requestAnimationFrame(() => setScrollVersion((n) => n + 1));
    });
  }, [registerImmediateZoomUpdate]);

  useEffect(() => {
    return registerImmediateRotationUpdate((nextRotation) => {
      const normalizedRotation = normalizeRotation(nextRotation);
      rotationRef.current = normalizedRotation;
      setRotation(normalizedRotation);
      requestAnimationFrame(() => setScrollVersion((n) => n + 1));
    });
  }, [registerImmediateRotationUpdate]);

  useEffect(() => {
    if (!containerRef.current) return;

    const handleLayoutChange = () => {
      
      setScrollVersion((n) => n + 1);
    };

    if (typeof ResizeObserver !== "undefined") {
      const resizeObserver = new ResizeObserver(handleLayoutChange);
      resizeObserver.observe(containerRef.current);
      return () => resizeObserver.disconnect();
    } else {
      
      window.addEventListener("resize", handleLayoutChange);
      return () => window.removeEventListener("resize", handleLayoutChange);
    }
  }, [containerRef]);

  useLayoutEffect(() => {
    const scrollEl = scrollElRef.current;
    if (scrollEl) {
      renderedScrollRef.current = {
        left: scrollEl.scrollLeft,
        top: scrollEl.scrollTop,
      };
    }
    rulerPageContentRef.current?.removeAttribute("transform");
  });

  const attachScrollEl = useCallback((el: HTMLElement) => {
    scrollCleanupRef.current?.();
    scrollElRef.current = el;
    const handler = () => {
      if (!isActiveRef.current && measurementsRef.current.length === 0) {
        return;
      }

      const dx = renderedScrollRef.current.left - el.scrollLeft;
      const dy = renderedScrollRef.current.top - el.scrollTop;
      if (dx !== 0 || dy !== 0) {
        rulerPageContentRef.current?.setAttribute(
          "transform",
          `translate(${dx} ${dy})`,
        );
      }

      if (scrollRafRef.current !== null) {
        return;
      }

      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        setScrollVersion((n) => n + 1);
      });
    };
    el.addEventListener("scroll", handler, { passive: true });
    scrollCleanupRef.current = () => {
      el.removeEventListener("scroll", handler);
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const tryAttach = () => {
      const el = findScrollEl(container);
      if (el) {
        attachScrollEl(el);
        return true;
      }
      return false;
    };

    if (!tryAttach()) {
      const timer = setTimeout(() => tryAttach(), 600);
      return () => {
        clearTimeout(timer);
        scrollCleanupRef.current?.();
      };
    }
    return () => scrollCleanupRef.current?.();
  }, [containerRef, attachScrollEl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const el = findScrollEl(container);
    if (el && el !== scrollElRef.current) attachScrollEl(el);
  }, [zoom, containerRef, attachScrollEl]);

  React.useImperativeHandle(ref, () => ({
    clearAll: (silent = false) => {
      firstPtRef.current = null;
      cursorDocRef.current = null;
      replaceMeasurements([], !silent);
      setFirstPt(null);
      setCursorS(null);
      setCursorDoc(null);
      setSelectedId(null);
      setHoveredId(null);
    },
    getMeasurements: () => measurementsRef.current,
    setMeasurements: (newMeasurements: Measurement[]) => {
      
      const validated = newMeasurements.filter((m) => validateMeasurement(m));
      replaceMeasurements(validated, true);
    },
    restoreMeasurements: (newMeasurements: Measurement[]) => {
      replaceMeasurements(
        newMeasurements.filter((measurement) =>
          validateMeasurement(measurement),
        ),
        false,
      );
    },
    onMeasurementsChange: (callback: (measurements: Measurement[]) => void) => {
      measurementsListenersRef.current.add(callback);
      
      return () => {
        measurementsListenersRef.current.delete(callback);
      };
    },
  }));

  useEffect(() => {
    if (!isActive) {
      firstPtRef.current = null;
      cursorDocRef.current = null;
      setFirstPt(null);
      setCursorS(null);
      setCursorDoc(null);
      setSelectedId(null);
      setHoveredId(null);
      setDrawThroughMode(false);
    }
  }, [isActive, setDrawThroughMode]);

  useEffect(() => {
    const wasCalibrationActive = wasCalibrationActiveRef.current;
    wasCalibrationActiveRef.current = isCalibrationActive;

    if (wasCalibrationActive !== isCalibrationActive) {
      firstPtRef.current = null;
      cursorDocRef.current = null;
      setFirstPt(null);
      setCursorS(null);
      setCursorDoc(null);
    }
  }, [isCalibrationActive]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Alt" || isEditableKeyboardTarget(e.target)) {
        return;
      }

      e.preventDefault();
      setDrawThroughMode(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        setDrawThroughMode(false);
      }
    };

    const onBlur = () => {
      setDrawThroughMode(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      setDrawThroughMode(false);
    };
  }, [isActive, setDrawThroughMode]);

  useEffect(() => {
    const el = containerRef.current;
    if (!isActive || !el) return;

    const toScreenPt = (e: MouseEvent): Point => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const toDocPagePt = (e: MouseEvent): PagePoint | null => {
      const pageEl = findPageAtClientPoint(el, e.clientX, e.clientY);
      if (!pageEl) return null;
      const pageIndex = parseInt(pageEl.dataset.pageIndex ?? "0", 10);
      const z = zoomRef.current;
      const effectiveRotation = getEffectivePageRotation(
        pageEl,
        rotationRef.current,
      );
      const docPoint = clientPointToPagePoint(
        pageEl,
        e.clientX,
        e.clientY,
        z,
        effectiveRotation,
      );
      return {
        pageIndex,
        x: docPoint.x,
        y: docPoint.y,
      };
    };

    const clearCursor = () => {
      setCursorS(null);
      setCursorDoc(null);
      cursorDocRef.current = null;
    };

    const onMove = (e: MouseEvent) => {
      const screenPt = toScreenPt(e);
      const docPt = toDocPagePt(e);

      if (docPt) {
        el.style.cursor = "crosshair";
        setCursorS(screenPt);
        setCursorDoc(docPt);
        cursorDocRef.current = docPt;
      } else if (firstPtRef.current !== null) {
        
        el.style.cursor = "crosshair";
        const result = nearestPageDocPt(
          screenPt,
          el,
          zoomRef.current,
          rotationRef.current,
          firstPtRef.current.pageIndex,
        );
        if (result) {
          setCursorS(result.screenPt);
          setCursorDoc(result.docPt);
          cursorDocRef.current = result.docPt;
        }
      } else {
        el.style.cursor = "default";
        clearCursor();
      }
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as Element;
      if (target.closest?.("[data-ruler-control]")) return;

      const hasMeasurementInProgress =
        firstPtRef.current !== null || drawThroughActiveRef.current || e.altKey;
      if (
        !hasMeasurementInProgress &&
        target.closest?.("[data-ruler-interactive]")
      ) {
        return;
      }

      const dp = toDocPagePt(e);
      const overPage = dp !== null;
      if (!overPage && firstPtRef.current === null) return;
      e.preventDefault();

      const nextPoint = dp ?? cursorDocRef.current;
      if (!nextPoint) return;

      const prev = firstPtRef.current;
      if (!prev) {
        firstPtRef.current = nextPoint;
        setFirstPt(nextPoint);
        setSelectedId(null);
        setHoveredId(null);
        return;
      }

      if (prev.pageIndex !== nextPoint.pageIndex) {
        
        firstPtRef.current = null;
        cursorDocRef.current = null;
        setFirstPt(null);
        setCursorS(null);
        setCursorDoc(null);
        return;
      }

      firstPtRef.current = null;
      setFirstPt(null);

      if (isCalibrationActive) {
        const distancePts = dist(prev, nextPoint);
        if (distancePts > 0) {
          onCalibrationMeasure?.({
            start: prev,
            end: nextPoint,
            pdfDistancePts: distancePts,
          });
        }
        return;
      }

      const id = createRulerMeasurementId();
      updateMeasurements(
        (m) => [...m, { id, start: prev, end: nextPoint }],
        true,
      );
    };

    const onLeave = () => {
      el.style.cursor = "";
      if (firstPtRef.current === null) clearCursor();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        firstPtRef.current = null;
        cursorDocRef.current = null;
        setFirstPt(null);
        setCursorS(null);
        setCursorDoc(null);
      }
    };

    el.addEventListener("mousemove", onMove);
    el.addEventListener("click", onClick);
    el.addEventListener("mouseleave", onLeave);
    document.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("click", onClick);
      el.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("keydown", onKey);
      el.style.cursor = "";
    };
  }, [
    containerRef,
    isActive,
    isCalibrationActive,
    onCalibrationMeasure,
    updateMeasurements,
  ]);

  const deleteMeasurement = useCallback(
    (id: string) => {
      updateMeasurements((prev) => prev.filter((m) => m.id !== id), true);
      
      if (selectedId === id) {
        setSelectedId(null);
      }
      if (hoveredId === id) {
        setHoveredId(null);
      }
    },
    [hoveredId, selectedId, updateMeasurements],
  );

  if (!isActive && measurements.length === 0) return null;

  const pagePointToScreen = (pt: PagePoint): Point | null => {
    const container = containerRef.current;
    if (!container) return null;
    const pageEl = container.querySelector(
      `[data-page-index="${pt.pageIndex}"]`,
    ) as HTMLElement | null;
    if (!pageEl) return null;
    const pageRect = pageEl.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const effectiveRotation = getEffectivePageRotation(pageEl, rotation);
    const displayPoint = pagePointToDisplayPoint(
      pageEl,
      pageRect,
      pt,
      zoom,
      effectiveRotation,
    );
    return {
      x: pageRect.left - containerRect.left + displayPoint.x,
      y: pageRect.top - containerRect.top + displayPoint.y,
    };
  };

  const firstPtS = firstPt ? pagePointToScreen(firstPt) : null;
  const renderedMeasurements = measurements.reduce<RulerRenderedMeasurement[]>(
    (items, measurement) => {
      const startS = pagePointToScreen(measurement.start);
      const endS = pagePointToScreen(measurement.end);
      if (!startS || !endS) {
        return items;
      }

      const measureScale = pickScale(
        measurement.start,
        measurement.end,
        pageMeasureScales,
        customScale,
      );

      items.push({
        measurement,
        startS,
        endS,
        distPts: dist(measurement.start, measurement.end),
        measureScale,
      });
      return items;
    },
    [],
  );
  const isMeasurementInteractionPassthroughActive =
    firstPt !== null || isDrawThroughActive;
  const liveLine =
    isActive && firstPtS && cursorS
      ? {
          startS: firstPtS,
          endS: cursorS,
          measureScale:
            !isCalibrationActive && firstPt && cursorDoc
              ? pickScale(firstPt, cursorDoc, pageMeasureScales, customScale)
              : null,
        }
      : null;

  return (
    
    <svg
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        overflow: "visible",
        zIndex: 100,
      }}
      onClick={(e) => {
        
        if (e.target === e.currentTarget) {
          setSelectedId(null);
        }
      }}
    >
      <defs>
        <filter id="ruler-shadow" x="-20%" y="-50%" width="140%" height="200%">
          <feDropShadow
            dx="0"
            dy="1"
            stdDeviation="2"
            floodColor="rgba(0,0,0,0.22)"
          />
        </filter>
      </defs>

      <RulerMeasurementLayer
        measurements={renderedMeasurements}
        zoom={zoom}
        selectedId={selectedId}
        hoveredId={hoveredId}
        labelVisibilityMode={labelVisibilityMode}
        isInteractionPassthroughActive={
          isMeasurementInteractionPassthroughActive
        }
        liveLine={liveLine}
        firstPoint={isActive ? firstPtS : null}
        cursor={isActive ? cursorS : null}
        pageContentRef={rulerPageContentRef}
        onSelect={setSelectedId}
        onDelete={deleteMeasurement}
        onHoverChange={setHoveredId}
        onClearAll={() => {
          replaceMeasurements([], true);
          setSelectedId(null);
          setHoveredId(null);
        }}
        onCycleLabelVisibilityMode={cycleLabelVisibilityMode}
      />
    </svg>
  );
});

RulerOverlay.displayName = "RulerOverlay";
