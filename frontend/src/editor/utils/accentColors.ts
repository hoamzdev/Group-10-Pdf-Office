

export type AccentHue =
  | "green"
  | "blue"
  | "red"
  | "orange"
  | "purple"
  | "teal"
  | "pink"
  | "amber"
  | "indigo"
  | "cyan"
  | "violet"
  | "gray";

const LIGHT_HEX: Record<AccentHue, string> = {
  green: "#16a34a",
  blue: "#2563eb",
  red: "#dc2626",
  orange: "#ea580c",
  purple: "#9333ea",
  teal: "#0d9488",
  pink: "#db2777",
  amber: "#d97706",
  indigo: "#4f46e5",
  cyan: "#0891b2",
  violet: "#7c3aed",
  gray: "#6b7280",
};

export const ACCENT_CYCLE: readonly AccentHue[] = [
  "green",
  "blue",
  "red",
  "orange",
  "purple",
  "teal",
  "pink",
  "amber",
  "indigo",
  "cyan",
];

export interface AccentColorOptions {
  
  themed?: boolean;
}

export function accentColor(
  hue: AccentHue,
  options?: AccentColorOptions,
): string {
  return (options?.themed ?? true)
    ? `var(--accent-${hue}, ${LIGHT_HEX[hue]})`
    : LIGHT_HEX[hue];
}

export function accentCycleColor(
  index: number,
  options?: AccentColorOptions,
): string {
  return accentColor(ACCENT_CYCLE[index % ACCENT_CYCLE.length], options);
}
