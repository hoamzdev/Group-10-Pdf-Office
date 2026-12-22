import { SegmentedControl as MantineSegmentedControl } from "@mantine/core";
import type { CSSProperties, ReactNode } from "react";
import { CONTROL_HEIGHT } from "@editor/ui/controlSizes";
import "@editor/ui/SegmentedControl.css";

export type SegmentedAccent =
  | "default"
  | "neutral"
  | "brand"
  | "ai"
  | "premium"
  | "danger"
  | "success"
  | "warning";
export type SegmentedSize = "xs" | "sm" | "md" | "lg";

export type SegmentedVariant = "primary" | "secondary";

const SEG_HEIGHT: Record<SegmentedSize, string> = {
  xs: "26px",
  sm: CONTROL_HEIGHT.sm,
  md: CONTROL_HEIGHT.md,
  lg: CONTROL_HEIGHT.lg,
};

export interface SegmentedOption<T extends string> {
  label: ReactNode;
  value: T;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accent?: SegmentedAccent;
  size?: SegmentedSize;
  variant?: SegmentedVariant;
  fullWidth?: boolean;
  disabled?: boolean;
  
  loading?: boolean;
  
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accent = "default",
  size = "sm",
  variant = "primary",
  fullWidth = false,
  disabled = false,
  loading = false,
  ariaLabel,
  className,
  style,
}: SegmentedControlProps<T>) {
  const classes = [
    "sui-seg",
    `sui-acc-${accent}`,
    `sui-seg--${variant}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const accentVars =
    variant === "secondary"
      ? { "--sc-color": "var(--_tint)", "--sc-label-color": "var(--_text)" }
      : {};

  return (
    <MantineSegmentedControl
      className={classes}
      style={{
        ...(accentVars as CSSProperties),
        
        height: SEG_HEIGHT[size],
        ...style,
      }}
      data={options.map((o) => ({
        label: o.label,
        value: o.value,
        disabled: o.disabled,
      }))}
      value={value}
      onChange={(v) => onChange(v as T)}
      size={size}
      fullWidth={fullWidth}
      disabled={disabled || loading}
      aria-label={ariaLabel}
    />
  );
}
