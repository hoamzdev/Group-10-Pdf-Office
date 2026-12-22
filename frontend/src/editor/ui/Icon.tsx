import type { CSSProperties } from "react";

import { COLORLESS_CLASS } from "@editor/icons/colorless";
import { DEFAULT_SIZE, STROKE_WIDTH } from "@editor/icons/icons.config";
import { ICONS, type IconName } from "@editor/icons/icons";

export { DEFAULT_SIZE, ICONS, STROKE_WIDTH, type IconName };

export interface IconProps {
  name: IconName;
  
  size?: number | string;
  
  strokeWidth?: number;
  
  filled?: boolean;
  
  colorless?: boolean;
  className?: string;
  style?: CSSProperties;
  
  title?: string;
}

export function isIconName(value: unknown): value is IconName {
  return typeof value === "string" && Object.hasOwn(ICONS, value);
}

export const MISSING_ICON: IconName = "circle-dashed";

const reported = new Set<string>();

function resolve(name: string): (typeof ICONS)[IconName] {
  if (isIconName(name)) return ICONS[name];
  
  if (import.meta.env.DEV && !reported.has(name)) {
    reported.add(name);
    console.error(
      `Icon: "${name}" is not in the icon map, drawing the placeholder instead. Fix the name, or add the svg to src/core/icons/svg/ and a line to src/core/icons/icons.ts.`,
    );
  }
  return ICONS[MISSING_ICON];
}

export function Icon({
  name,
  size = DEFAULT_SIZE,
  strokeWidth = STROKE_WIDTH,
  filled = false,
  colorless = false,
  className,
  style,
  title,
}: IconProps) {
  const { Component, kind } = resolve(name);
  const brand = kind === "brand";

  return (
    <Component
      data-missing-icon={isIconName(name) ? undefined : name}
      width={size}
      height={size}
      
      {...(brand
        ? {}
        : { strokeWidth, fill: filled ? "currentColor" : "none" })}
      className={
        colorless && brand
          ? [COLORLESS_CLASS, className].filter(Boolean).join(" ")
          : className
      }
      style={style}
      focusable={false}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
    />
  );
}
