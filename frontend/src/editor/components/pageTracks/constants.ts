
export const TRACK_GEOMETRY = {
  tileWidthRem: 8.5,
  tileCanvasHeightRem: 11.5,
  tileFooterHeightRem: 1.375,
  
  gapRem: 1.5,
  
  lanePaddingXRem: 1.5,
  
  overscan: 6,
} as const;

export const rootFontSizePx = (): number => {
  if (typeof window === "undefined") return 16;
  const parsed = parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  return Number.isNaN(parsed) ? 16 : parsed;
};
