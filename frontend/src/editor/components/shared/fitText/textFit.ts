import { RefObject, useEffect } from "react";

export type AdjustFontSizeOptions = {
  
  maxFontSizePx?: number;
  
  minFontScale?: number;
  
  stepScale?: number;
  
  maxLines?: number;
  
  singleLine?: boolean;
};

export function adjustFontSizeToFit(
  element: HTMLElement,
  options: AdjustFontSizeOptions = {},
): () => void {
  if (!element) return () => {};

  const computed = window.getComputedStyle(element);
  const baseFontPx =
    options.maxFontSizePx ?? parseFloat(computed.fontSize || "16");
  const minScale = Math.max(0.1, options.minFontScale ?? 0.7);
  const stepScale = Math.max(0.005, options.stepScale ?? 0.05);
  const singleLine = options.singleLine ?? false;
  const maxLines = options.maxLines;

  if (singleLine) {
    element.style.whiteSpace = "nowrap";
  }
  
  element.style.wordBreak = "keep-all";
  element.style.overflowWrap = "normal";
  
  element.style.setProperty("hyphens", "manual");
  element.style.overflow = "visible";

  const minFontPx = baseFontPx * minScale;
  const stepPx = Math.max(0.5, baseFontPx * stepScale);

  const fit = () => {
    
    element.style.fontSize = `${baseFontPx}px`;

    let maxHeight = Number.POSITIVE_INFINITY;
    if (typeof maxLines === "number" && maxLines > 0) {
      const cs = window.getComputedStyle(element);
      const lineHeight = parseFloat(cs.lineHeight) || baseFontPx * 1.2;
      maxHeight = lineHeight * maxLines + 0.1; 
    }

    let current = baseFontPx;
    
    let iterations = 0;
    while (iterations < 200) {
      const fitsWidth = element.scrollWidth <= element.clientWidth + 1; 
      const fitsHeight = element.scrollHeight <= maxHeight + 1;
      const fits = fitsWidth && fitsHeight;
      if (fits || current <= minFontPx) break;
      current = Math.max(minFontPx, current - stepPx);
      element.style.fontSize = `${current}px`;
      iterations += 1;
    }
  };

  const raf = requestAnimationFrame(fit);

  const ro = new ResizeObserver(() => fit());
  ro.observe(element);
  if (element.parentElement) ro.observe(element.parentElement);

  const mo = new MutationObserver(() => fit());
  mo.observe(element, { characterData: true, childList: true, subtree: true });

  return () => {
    cancelAnimationFrame(raf);
    try {
      ro.disconnect();
    } catch {
      /* Ignore errors */
    }
    try {
      mo.disconnect();
    } catch {
      /* Ignore errors */
    }
  };
}

export function useAdjustFontSizeToFit(
  ref: RefObject<HTMLElement | null>,
  options: AdjustFontSizeOptions = {},
) {
  useEffect(() => {
    if (!ref.current) return;
    const cleanup = adjustFontSizeToFit(ref.current, options);
    return cleanup;
  }, [
    ref,
    options.maxFontSizePx,
    options.minFontScale,
    options.stepScale,
    options.maxLines,
    options.singleLine,
  ]);
}
