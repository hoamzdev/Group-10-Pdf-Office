import { useEffect, useRef } from "react";
import {
  useSelectionPlugin,
  useSelectionCapability,
  glyphAt,
} from "@embedpdf/plugin-selection/react";
import { useInteractionManagerCapability } from "@embedpdf/plugin-interaction-manager/react";
import type { Position, PdfPageGeometry, PdfRun } from "@embedpdf/models";

interface TextSelectionHandlerProps {
  documentId: string;
  pageIndex: number;
}

const TRIPLE_CLICK_TIME_THRESHOLD = 500;

const TRIPLE_CLICK_POSITION_THRESHOLD = 20;

const WORD_CHAR_REGEX = /[\p{L}\p{N}_]/u;

function findRunForGlyph(
  geo: PdfPageGeometry,
  glyphIndex: number,
): PdfRun | null {
  for (const run of geo.runs) {
    const runEnd = run.charStart + run.glyphs.length - 1;
    if (glyphIndex >= run.charStart && glyphIndex <= runEnd) {
      return run;
    }
  }
  return null;
}

function findWordBoundariesInText(
  text: string,
  charIndex: number,
): { start: number; end: number } | null {
  if (charIndex < 0 || charIndex >= text.length) return null;

  const char = text[charIndex];

  if (/\s/.test(char)) return null;

  if (WORD_CHAR_REGEX.test(char)) {
    let start = charIndex;
    while (start > 0 && WORD_CHAR_REGEX.test(text[start - 1])) start--;

    let end = charIndex;
    while (end < text.length - 1 && WORD_CHAR_REGEX.test(text[end + 1])) end++;

    return { start, end };
  }

  return { start: charIndex, end: charIndex };
}

function findLineBoundaries(
  geo: PdfPageGeometry,
  glyphIndex: number,
): { start: number; end: number } | null {
  let targetRunIndex = -1;
  for (let i = 0; i < geo.runs.length; i++) {
    const run = geo.runs[i];
    const runEnd = run.charStart + run.glyphs.length - 1;
    if (glyphIndex >= run.charStart && glyphIndex <= runEnd) {
      targetRunIndex = i;
      break;
    }
  }

  if (targetRunIndex === -1) return null;

  const targetRun = geo.runs[targetRunIndex];
  const targetY = targetRun.rect.y;
  const targetH = targetRun.rect.height;
  const threshold = targetH * 0.5;

  let firstRunIndex = targetRunIndex;
  while (firstRunIndex > 0) {
    const prevRun = geo.runs[firstRunIndex - 1];
    if (Math.abs(prevRun.rect.y - targetY) < threshold) {
      firstRunIndex--;
    } else {
      break;
    }
  }

  let lastRunIndex = targetRunIndex;
  while (lastRunIndex < geo.runs.length - 1) {
    const nextRun = geo.runs[lastRunIndex + 1];
    if (Math.abs(nextRun.rect.y - targetY) < threshold) {
      lastRunIndex++;
    } else {
      break;
    }
  }

  const firstRun = geo.runs[firstRunIndex];
  const lastRun = geo.runs[lastRunIndex];

  return {
    start: firstRun.charStart,
    end: lastRun.charStart + lastRun.glyphs.length - 1,
  };
}

export function TextSelectionHandler({
  documentId,
  pageIndex,
}: TextSelectionHandlerProps) {
  const { plugin: selPlugin } = useSelectionPlugin();
  const { provides: selCapability } = useSelectionCapability();
  const { provides: imCapability } = useInteractionManagerCapability();

  const lastDblClickRef = useRef<{ time: number; x: number; y: number } | null>(
    null,
  );
  const tripleClickTimeRef = useRef(0);

  useEffect(() => {
    if (!selPlugin || !selCapability || !imCapability) return;

    const handlers = {
      onDoubleClick: (pos: Position, _evt: unknown, modeId: string) => {
        if (
          Date.now() - tripleClickTimeRef.current <
          TRIPLE_CLICK_TIME_THRESHOLD
        ) {
          return;
        }

        if (!selCapability.isEnabledForMode(modeId, documentId)) return;

        const state = selCapability.getState(documentId);
        const geo = state.geometry[pageIndex];
        if (!geo) return;

        const g = glyphAt(geo, pos);
        if (g === -1) return;

        const run = findRunForGlyph(geo, g);
        if (!run || run.glyphs.length === 0) return;

        const localIndex = g - run.charStart;

        const plugin = selPlugin as unknown as {
          getCoreDocument: (
            documentId: string,
          ) => { document?: unknown } | null | undefined;
          engine: {
            getTextSlices: (
              document: unknown,
              slices: {
                pageIndex: number;
                charIndex: number;
                charCount: number;
              }[],
            ) => {
              wait: (
                onOk: (texts: string[]) => void,
                onErr: () => void,
              ) => void;
            };
          };
        };
        try {
          const coreDoc = plugin.getCoreDocument(documentId);
          if (!coreDoc?.document) return;

          const task = plugin.engine.getTextSlices(coreDoc.document, [
            {
              pageIndex,
              charIndex: run.charStart,
              charCount: run.glyphs.length,
            },
          ]);

          task.wait(
            (texts: string[]) => {
              const text = texts[0];
              if (!text) return;

              const boundaries = findWordBoundariesInText(text, localIndex);
              if (!boundaries) return;

              lastDblClickRef.current = {
                time: Date.now(),
                x: pos.x,
                y: pos.y,
              };

              selCapability.setSelection(
                {
                  start: {
                    page: pageIndex,
                    index: run.charStart + boundaries.start,
                  },
                  end: {
                    page: pageIndex,
                    index: run.charStart + boundaries.end,
                  },
                },
                documentId,
              );
            },
            () => {
              /* ignore errors */
            },
          );
        } catch {
          // Engine access failed - silently ignore
        }
      },

      onClick: (pos: Position, _evt: unknown, modeId: string) => {
        const dbl = lastDblClickRef.current;
        if (!dbl) return;

        if (!selCapability.isEnabledForMode(modeId, documentId)) return;

        const now = Date.now();
        const timeDiff = now - dbl.time;
        const dx = Math.abs(pos.x - dbl.x);
        const dy = Math.abs(pos.y - dbl.y);

        if (
          timeDiff < TRIPLE_CLICK_TIME_THRESHOLD &&
          dx < TRIPLE_CLICK_POSITION_THRESHOLD &&
          dy < TRIPLE_CLICK_POSITION_THRESHOLD
        ) {
          const state = selCapability.getState(documentId);
          const geo = state.geometry[pageIndex];
          if (!geo) return;

          const g = glyphAt(geo, pos);
          if (g === -1) return;

          const line = findLineBoundaries(geo, g);
          if (!line) return;

          tripleClickTimeRef.current = now;
          lastDblClickRef.current = null;

          selCapability.setSelection(
            {
              start: { page: pageIndex, index: line.start },
              end: { page: pageIndex, index: line.end },
            },
            documentId,
          );
        }
      },
    };

    return imCapability.registerAlways({
      scope: { type: "page", documentId, pageIndex },
      handlers,
    });
  }, [selPlugin, selCapability, imCapability, documentId, pageIndex]);

  return null;
}
