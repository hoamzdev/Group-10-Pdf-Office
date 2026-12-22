import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Tooltip } from "@editor/components/shared/Tooltip";
import { SelectByNumberPopover } from "@editor/components/pageTracks/SelectByNumberPopover";
import { TrackNameField } from "@editor/components/pageTracks/TrackNameField";
import { FileId } from "@editor/types/file";
import { Track } from "@editor/components/pageTracks/types";
import { TrackThumbnailStore } from "@editor/components/pageTracks/hooks/useTrackThumbnails";
import { PageClickModifiers } from "@editor/components/pageTracks/hooks/useTrackSelection";
import TrackPageTile from "@editor/components/pageTracks/TrackPageTile";
import TrackPageViewModal from "@editor/components/pageTracks/TrackPageViewModal";
import {
  TRACK_GEOMETRY,
  rootFontSizePx,
} from "@editor/components/pageTracks/constants";
import styles from "@editor/components/pageTracks/PageTracks.module.css";

export const trackDroppableId = (fileId: FileId) => `track:${fileId}`;

export const trackZoneId = (fileId: FileId) => `zone:${fileId}`;
export const trackHandleId = (fileId: FileId) => `trackhandle:${fileId}`;

export interface DropHint {
  fileId: FileId;
  
  beforePageId: string | null;
}

function GapHandle({
  left,
  top,
  width,
  beforePosition,
  onSplit,
  onInsert,
}: {
  
  left: number;
  
  top: number;
  width: number;
  
  beforePosition: number;
  onSplit?: () => void;
  onInsert: () => void;
}) {
  const { t } = useTranslation();
  const splitLabel = t("pageTracks.splitHere", "Split here");
  const insertLabel = t("pageTracks.insertBlank", "Insert blank page");
  return (
    <div
      className={styles.gapHandle}
      style={{ left, top, width, height: "var(--pt-tile-h)" }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <Tooltip content={insertLabel} position="top">
        <button
          type="button"
          className={styles.gapAction}
          aria-label={insertLabel}
          data-insert-before={beforePosition}
          onClick={onInsert}
        >
          <Icon name="plus" size="1em" />
        </button>
      </Tooltip>
      {onSplit && (
        <Tooltip content={splitLabel} position="top">
          <button
            type="button"
            className={styles.gapAction}
            aria-label={splitLabel}
            data-split-before={beforePosition}
            onClick={onSplit}
          >
            <Icon name="scissors" size="1em" />
          </button>
        </Tooltip>
      )}
    </div>
  );
}

export interface TrackRowProps {
  track: Track;
  name: string;
  
  isNew: boolean;
  versionNumber: number | undefined;
  selectedIds: Set<string>;
  draggingIds: Set<string>;
  dropHint: DropHint | null;
  
  wrap: boolean;
  
  zoom: number;
  
  scrollerRef: React.RefObject<HTMLDivElement | null>;
  
  layoutVersion: number;
  
  trackDragging: boolean;
  changed: boolean;
  thumbnails: TrackThumbnailStore;
  onSelectPage: (
    fileId: FileId,
    pageId: string,
    modifiers: PageClickModifiers,
  ) => void;
  onSelectTrack: (fileId: FileId) => void;
  
  onSelectNumbers: (fileId: FileId, pageNumbers: number[]) => void;
  onOpenInViewer: (fileId: FileId) => void;
  
  onRename: (track: Track, name: string) => Promise<void>;
  
  onClearSelection: () => void;
  
  onSplit: (fileId: FileId, startPageId: string) => void;
  
  onInsertBlank: (fileId: FileId, beforePageId: string | null) => void;
  onRotate: (pageIds: string[], delta: number) => void;
  onDelete: (pageIds: string[]) => void;
  onDuplicate: (pageIds: string[]) => void;
  onShiftPage: (pageId: string, by: -1 | 1) => void;
  
  onClose: (fileId: FileId) => void;
}

function TrackRowImpl({
  track,
  name,
  versionNumber,
  selectedIds,
  draggingIds,
  dropHint,
  wrap,
  zoom,
  scrollerRef,
  layoutVersion,
  isNew,
  trackDragging,
  changed,
  thumbnails,
  onSelectPage,
  onSelectTrack,
  onSelectNumbers,
  onOpenInViewer,
  onRename,
  onClearSelection,
  onSplit,
  onInsertBlank,
  onRotate,
  onDelete,
  onDuplicate,
  onShiftPage,
  onClose,
}: TrackRowProps) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({
    id: trackDroppableId(track.fileId),
    data: { type: "track", fileId: track.fileId },
  });

  const { listeners: handleListeners, setNodeRef: setHandleRef } = useDraggable(
    {
      id: trackHandleId(track.fileId),
      data: { type: "trackHandle", fileId: track.fileId },
    },
  );
  const { setNodeRef: setZoneRef } = useDroppable({
    id: trackZoneId(track.fileId),
    data: { type: "zone", fileId: track.fileId },
  });

  const laneRef = useRef<HTMLDivElement | null>(null);
  const laneInnerRef = useRef<HTMLDivElement | null>(null);

  const [collapsed, setCollapsed] = useState(false);

  const [viewPageId, setViewPageId] = useState<string | null>(null);

  const geometry = useMemo(() => {
    const px = rootFontSizePx();
    const tileWidthRem = TRACK_GEOMETRY.tileWidthRem * zoom;
    const tileHeightRem = TRACK_GEOMETRY.tileCanvasHeightRem * zoom;
    const tileFooterRem = TRACK_GEOMETRY.tileFooterHeightRem * zoom;
    const gapRem = TRACK_GEOMETRY.gapRem * zoom;
    return {
      gapPx: gapRem * px,
      lanePadPx: TRACK_GEOMETRY.lanePaddingXRem * px,
      tileWidthPx: tileWidthRem * px,
      
      colStride: (tileWidthRem + gapRem) * px,
      
      rowStride: (tileHeightRem + tileFooterRem + gapRem) * px,
      cssVars: {
        "--pt-zoom": `${zoom}`,
        "--pt-tile-w": `${tileWidthRem}rem`,
        "--pt-tile-h": `${tileHeightRem}rem`,
        "--pt-tile-footer-h": `${tileFooterRem}rem`,
        "--pt-lane-pad-x": `${TRACK_GEOMETRY.lanePaddingXRem}rem`,
        "--pt-gap": `${gapRem}rem`,
      } as React.CSSProperties,
    };
  }, [zoom]);

  const pageCount = track.pages.length;

  const [laneWidth, setLaneWidth] = useState(0);

  useLayoutEffect(() => {
    const element = laneRef.current;
    if (!element) return;
    const padding = 2 * geometry.lanePadPx;
    setLaneWidth(Math.max(0, element.clientWidth - padding));
  }, [wrap, collapsed, geometry.lanePadPx]);

  useEffect(() => {
    const element = laneRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      setLaneWidth(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [collapsed]);

  const columns = useMemo(() => {
    if (!wrap || laneWidth <= 0) return 1;
    return Math.max(
      1,
      Math.floor((laneWidth + geometry.gapPx) / geometry.colStride),
    );
  }, [wrap, laneWidth, geometry.gapPx, geometry.colStride]);

  const rowCount = wrap ? Math.ceil(pageCount / columns) : pageCount;

  const wrapColStride = useMemo(() => {
    if (!wrap || columns <= 1) return geometry.colStride;
    const gap = (laneWidth - columns * geometry.tileWidthPx) / (columns - 1);
    return geometry.tileWidthPx + Math.max(geometry.gapPx, gap);
  }, [
    wrap,
    columns,
    laneWidth,
    geometry.tileWidthPx,
    geometry.gapPx,
    geometry.colStride,
  ]);

  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    if (!wrap) {
      setScrollMargin((prev) => (prev === 0 ? prev : 0));
      return;
    }
    const inner = laneInnerRef.current;
    const scroller = scrollerRef.current;
    if (!inner || !scroller) return;
    const margin =
      inner.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop;
    setScrollMargin((prev) => (Math.abs(prev - margin) > 0.5 ? margin : prev));
  }, [
    wrap,
    collapsed,
    layoutVersion,
    columns,
    rowCount,
    pageCount,
    scrollerRef,
  ]);

  const virtualizer = useVirtualizer({
    count: wrap ? rowCount : pageCount,
    horizontal: !wrap,
    getScrollElement: () => (wrap ? scrollerRef.current : laneRef.current),
    estimateSize: () => (wrap ? geometry.rowStride : geometry.colStride),
    overscan: wrap ? 1 : TRACK_GEOMETRY.overscan,
    scrollMargin: wrap ? scrollMargin : 0,
  });

  useLayoutEffect(() => {
    virtualizer.measure();
  }, [virtualizer, zoom, wrap]);

  const setLaneRef = useCallback(
    (element: HTMLDivElement | null) => {
      laneRef.current = element;
      setNodeRef(element);
    },
    [setNodeRef],
  );

  const selectedInTrack = useMemo(
    () =>
      track.pages
        .filter((page) => selectedIds.has(page.id))
        .map((page) => page.id),
    [track.pages, selectedIds],
  );

  const allSelectedInTrack =
    track.pages.length > 0 && selectedInTrack.length === track.pages.length;
  const selectAllLabel = allSelectedInTrack
    ? t("workbenchBar.deselectAll", "Deselect All")
    : t("workbenchBar.selectAll", "Select All");

  const numberedPages = useMemo(
    () =>
      track.pages.map((page, index) => ({
        id: page.id,
        pageNumber: index + 1,
      })),
    [track.pages],
  );
  const handleSelectNumbers = useCallback(
    (pageNumbers: number[]) => onSelectNumbers(track.fileId, pageNumbers),
    [onSelectNumbers, track.fileId],
  );

  const handleSelectTrack = useCallback(
    () => onSelectTrack(track.fileId),
    [onSelectTrack, track.fileId],
  );

  const handleSplitPage = useCallback(
    (startPageId: string) => onSplit(track.fileId, startPageId),
    [onSplit, track.fileId],
  );
  const handleInsertBlank = useCallback(
    (beforePageId: string | null) => onInsertBlank(track.fileId, beforePageId),
    [onInsertBlank, track.fileId],
  );

  const hintActive = dropHint?.fileId === track.fileId;
  const collapseLabel = collapsed
    ? t("pageTracks.track.expand", "Expand")
    : t("pageTracks.track.collapse", "Collapse");

  const handleViewPage = useCallback((pageId: string) => {
    setViewPageId(pageId);
  }, []);
  
  const viewIndex =
    viewPageId == null ? -1 : track.pages.findIndex((p) => p.id === viewPageId);

  return (
    <section
      ref={setZoneRef}
      style={geometry.cssVars}
      className={[
        styles.track,
        isOver ? styles.trackDropActive : "",
        trackDragging ? styles.trackDragging : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-track-file-id={track.fileId}
      data-changed={changed}
      aria-label={name}
    >
      <header
        ref={setHandleRef}
        className={styles.trackHeader}
        {...handleListeners}
      >
        <Tooltip position="bottom" content={collapseLabel}>
          <ActionIcon
            className={styles.trackCollapse}
            variant="quiet"
            size="sm"
            aria-label={collapseLabel}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? (
              <Icon name="chevron-right" size="1.25rem" />
            ) : (
              <Icon name="chevron-down" size="1.25rem" />
            )}
          </ActionIcon>
        </Tooltip>
        <TrackNameField
          name={name}
          onRename={(nextName) => onRename(track, nextName)}
        />
        <span className={styles.trackMeta}>
          {[
            versionNumber != null && versionNumber > 1
              ? `v${versionNumber}`
              : null,
            t("pageTracks.pageCount", "{{count}} pages", {
              count: track.pages.length,
            }),
            changed ? t("pageTracks.edited", "edited") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <Tooltip
          position="bottom"
          content={t("openInViewer", "Open in Viewer")}
        >
          <ActionIcon
            className={styles.trackLeadAction}
            variant="quiet"
            size="sm"
            aria-label={t("openInViewer", "Open in Viewer")}

            disabled={track.pages.length === 0 || isNew}
            onClick={() => onOpenInViewer(track.fileId)}
          >
            <Icon name="eye" size="1rem" />
          </ActionIcon>
        </Tooltip>

        <div className={styles.trackActions}>
          <Tooltip position="bottom" content={selectAllLabel}>
            <ActionIcon
              variant="quiet"
              size="sm"
              aria-label={selectAllLabel}
              disabled={track.pages.length === 0}
              onClick={handleSelectTrack}
            >
              <Icon name="select-all" size="1rem" />
            </ActionIcon>
          </Tooltip>
          <SelectByNumberPopover
            label={t("workbenchBar.selectByNumber", "Select by Page Numbers")}
            iconSize="1rem"
            actionSize="sm"
            pages={numberedPages}
            maxPages={track.pages.length}
            selectedPageIds={selectedInTrack}
            onSelect={handleSelectNumbers}
          />
          <Tooltip
            position="bottom"
            content={t("pageTracks.track.close", "Close file")}
          >
            <ActionIcon
              variant="quiet"
              size="sm"
              accent="danger"
              aria-label={t("pageTracks.track.close", "Close file")}
              disabled={isNew}
              onClick={() => onClose(track.fileId)}
            >
              <Icon name="x" size="1rem" />
            </ActionIcon>
          </Tooltip>
        </div>
      </header>

      {!collapsed && (
        <div
          ref={setLaneRef}
          data-track-lane={track.fileId}
          className={[
            styles.lane,
            wrap ? styles.laneWrap : "",
            track.pages.length === 0 ? styles.laneEmpty : "",
          ]
            .filter(Boolean)
            .join(" ")}

          onClick={(event) => {
            if (event.target === event.currentTarget) onClearSelection();
          }}
        >
          {track.pages.length === 0 && (
            <span className={styles.laneHint}>
              {t(
                "pageTracks.emptyTrack",
                "No pages left. Drag pages here, or save to close this file.",
              )}
            </span>
          )}
          {pageCount > 0 && (
            <div
              ref={laneInnerRef}
              className={styles.laneInner}
              style={
                {
                  "--pt-col-gap": `${wrapColStride - geometry.tileWidthPx}px`,
                  width: wrap ? "100%" : virtualizer.getTotalSize(),
                  height: wrap ? virtualizer.getTotalSize() : undefined,
                } as React.CSSProperties
              }
            >
              {virtualizer.getVirtualItems().map((item) => {
                
                if (!wrap) {
                  const page = track.pages[item.index];
                  if (!page) return null;
                  return (
                    <React.Fragment key={page.id}>
                      <TrackPageTile
                        page={page}
                        trackFileId={track.fileId}
                        position={item.index + 1}
                        isLast={item.index === pageCount - 1}
                        offsetX={item.start}
                        offsetY={0}
                        selected={selectedIds.has(page.id)}
                        dragging={draggingIds.has(page.id)}
                        dropBefore={
                          hintActive && dropHint?.beforePageId === page.id
                        }
                        dropAfterLast={
                          hintActive &&
                          dropHint?.beforePageId == null &&
                          item.index === pageCount - 1
                        }
                        thumbnails={thumbnails}
                        onSelect={onSelectPage}
                        onViewPage={handleViewPage}
                        onRotate={onRotate}
                        onDelete={onDelete}
                        onDuplicate={onDuplicate}
                        onShift={onShiftPage}
                      />
                      <GapHandle
                        left={
                          item.index > 0
                            ? item.start - geometry.gapPx / 2
                            : -geometry.lanePadPx / 2
                        }
                        top={0}
                        width={
                          item.index > 0 ? geometry.gapPx : geometry.lanePadPx
                        }
                        beforePosition={item.index + 1}
                        onSplit={
                          item.index > 0
                            ? () => handleSplitPage(page.id)
                            : undefined
                        }
                        onInsert={() => handleInsertBlank(page.id)}
                      />
                      {item.index === pageCount - 1 && (
                        <GapHandle
                          left={
                            item.start +
                            geometry.tileWidthPx +
                            geometry.gapPx / 2
                          }
                          top={0}
                          width={geometry.gapPx}
                          beforePosition={pageCount + 1}
                          onInsert={() => handleInsertBlank(null)}
                        />
                      )}
                    </React.Fragment>
                  );
                }
                
                const rowTop = item.start - scrollMargin;
                const rowStartIndex = item.index * columns;
                const gapBefore = wrapColStride - geometry.tileWidthPx;
                return Array.from({ length: columns }, (_unused, col) => {
                  const pageIndex = rowStartIndex + col;
                  const page = track.pages[pageIndex];
                  if (!page) return null;
                  return (
                    <React.Fragment key={page.id}>
                      <TrackPageTile
                        page={page}
                        trackFileId={track.fileId}
                        position={pageIndex + 1}
                        isLast={pageIndex === pageCount - 1}
                        offsetX={col * wrapColStride}
                        offsetY={rowTop}
                        selected={selectedIds.has(page.id)}
                        dragging={draggingIds.has(page.id)}
                        dropBefore={
                          hintActive && dropHint?.beforePageId === page.id
                        }
                        dropAfterLast={
                          hintActive &&
                          dropHint?.beforePageId == null &&
                          pageIndex === pageCount - 1
                        }
                        thumbnails={thumbnails}
                        onSelect={onSelectPage}
                        onViewPage={handleViewPage}
                        onRotate={onRotate}
                        onDelete={onDelete}
                        onDuplicate={onDuplicate}
                        onShift={onShiftPage}
                      />
                      <GapHandle
                        left={
                          col > 0
                            ? col * wrapColStride - gapBefore / 2
                            : -geometry.lanePadPx / 2
                        }
                        top={rowTop}
                        width={col > 0 ? gapBefore : geometry.lanePadPx}
                        beforePosition={pageIndex + 1}
                        onSplit={
                          pageIndex > 0
                            ? () => handleSplitPage(page.id)
                            : undefined
                        }
                        onInsert={() => handleInsertBlank(page.id)}
                      />
                      {pageIndex === pageCount - 1 && (
                        <GapHandle
                          
                          left={
                            col * wrapColStride +
                            geometry.tileWidthPx +
                            (col < columns - 1
                              ? gapBefore
                              : geometry.lanePadPx) /
                              2
                          }
                          top={rowTop}
                          width={
                            col < columns - 1 ? gapBefore : geometry.lanePadPx
                          }
                          beforePosition={pageCount + 1}
                          onInsert={() => handleInsertBlank(null)}
                        />
                      )}
                    </React.Fragment>
                  );
                });
              })}
            </div>
          )}
        </div>
      )}

      {viewIndex >= 0 && (

        <div
          style={{ display: "contents" }}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <TrackPageViewModal
            pages={track.pages}
            index={viewIndex}
            onIndexChange={(next) =>
              setViewPageId(track.pages[next]?.id ?? null)
            }
            thumbnails={thumbnails}
            onClose={() => setViewPageId(null)}
          />
        </div>
      )}
    </section>
  );
}

export const TrackRow = React.memo(TrackRowImpl);
export default TrackRow;
