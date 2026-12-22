
export const CONTROL_HEIGHT = {
  sm: "30px",
  md: "36px",
  lg: "42px",
  xl: "48px",
} as const;

export type ControlSize = keyof typeof CONTROL_HEIGHT;

export const CONTROL_PADDING = {
  none: "0",
  xs: "0.5rem",
  sm: "0.75rem",
  md: "1rem",
  lg: "1.25rem",
  xl: "1.5rem",
} as const;

export type ControlPadding = keyof typeof CONTROL_PADDING;

export const CONTROL_FONT_SIZE = {
  xs: 0.75,
  sm: 0.875,
  md: 1.0,
  lg: 1.125,
  xl: 1.25,
} as const;

export type ControlFontSize = keyof typeof CONTROL_FONT_SIZE;

export function resolveFontSize(
  size: ControlSize,
  fontSize: ControlFontSize,
): string {
  const base = CONTROL_FONT_SIZE[size];
  const factor = CONTROL_FONT_SIZE[fontSize] / CONTROL_FONT_SIZE.md;
  return `${(base * factor).toFixed(3)}rem`;
}
