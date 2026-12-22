import { Pill as MantinePill } from "@mantine/core";
import type {
  CSSProperties,
  HTMLAttributes,
  KeyboardEvent,
  ReactNode,
} from "react";
import "@editor/ui/Chip.css";

export type ChipAccent =
  | "default"
  | "neutral"
  | "brand"
  | "ai"
  | "premium"
  | "danger"
  | "success"
  | "warning";
export type ChipSize = "xs" | "sm" | "md" | "lg";

export type ChipVariant = "primary" | "secondary";

export interface ChipProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "onClick"
> {
  accent?: ChipAccent;
  variant?: ChipVariant;
  size?: ChipSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  
  loading?: boolean;
  onRemove?: () => void;
  onClick?: () => void;
  
  showDot?: boolean;
  
  dashed?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
  className?: string;
}

export function Chip({
  accent = "default",
  variant = "secondary",
  size = "md",
  leadingIcon,
  trailingIcon,
  loading = false,
  onRemove,
  onClick,
  showDot,
  dashed,
  style,
  children,
  className,
  ...rest
}: ChipProps) {
  const classes = [
    "sui-chip",
    `sui-acc-${accent}`,
    `sui-chip--${variant}`,
    onClick ? "sui-chip--interactive" : "",
    loading ? "sui-chip--loading" : "",
    dashed ? "sui-chip--dashed" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const interactive = !!onClick && !loading;
  const removable = !!onRemove && !loading;
  const buttonProps = interactive
    ? {
        role: "button",
        tabIndex: 0,
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        },
      }
    : {};

  const rootProps = {
    ...(interactive ? { onClick } : {}),
    ...(removable ? {} : buttonProps),
  };

  return (
    <MantinePill
      {...rest}
      className={classes}
      style={style}
      size={size}
      withRemoveButton={removable}
      onRemove={onRemove}
      {...rootProps}
    >
      {showDot && <span className="sui-chip__dot" aria-hidden />}
      {loading ? (
        <span className="sui-chip__spinner" aria-hidden />
      ) : leadingIcon ? (
        <span className="sui-chip__icon" aria-hidden>
          {leadingIcon}
        </span>
      ) : null}
      <span className="sui-chip__label" {...(removable ? buttonProps : {})}>
        {children}
      </span>
      {trailingIcon && !onRemove && (
        <span className="sui-chip__icon" aria-hidden>
          {trailingIcon}
        </span>
      )}
    </MantinePill>
  );
}
