import { ActionIcon as MantineActionIcon } from "@mantine/core";
import { forwardRef } from "react";
import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  ElementType,
  ReactNode,
} from "react";
import { CONTROL_HEIGHT } from "@editor/ui/controlSizes";
import "@editor/ui/ActionIcon.css";

export type ActionIconVariant = "primary" | "secondary" | "tertiary" | "quiet";
export type ActionIconAccent =
  | "default"
  | "neutral"
  | "brand"
  | "ai"
  | "premium"
  | "danger"
  | "success"
  | "warning";
export type ActionIconSize = "sm" | "md" | "lg" | "xl";
export type ActionIconShape = "default" | "circle" | "pill";

type ActionIconOwnProps = {
  variant?: ActionIconVariant;
  accent?: ActionIconAccent;
  size?: ActionIconSize;
  shape?: ActionIconShape;
  
  "aria-label": string;
  loading?: boolean;
  
  hover?: boolean;
  
  as?: ElementType;
  style?: CSSProperties;
  
  children?: ReactNode;
};

export type ActionIconProps = ActionIconOwnProps &
  Omit<
    ComponentPropsWithoutRef<"button">,
    keyof ActionIconOwnProps | "color"
  > & {
    href?: string;
    target?: string;
    rel?: string;
  };

const MANTINE_VARIANT: Record<ActionIconVariant, string> = {
  primary: "filled",
  secondary: "outline",
  tertiary: "subtle",
  quiet: "subtle",
};

export const ActionIcon = forwardRef<HTMLButtonElement, ActionIconProps>(
  function ActionIcon(
    {
      variant = "primary",
      accent = "default",
      size = "md",
      shape = "default",
      loading = false,
      hover = true,
      as,
      disabled,
      className,
      style,
      children,
      ...rest
    },
    ref,
  ) {
    const classes = [
      "sui-ai",
      `sui-acc-${accent}`,
      `sui-ai--${variant}`,
      shape !== "default" ? `sui-ai--${shape}` : "",
      !hover ? "sui-ai--no-hover" : "",
      className ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    const accentVars =
      variant === "primary"
        ? {
            "--ai-bg": "var(--_solid)",
            "--ai-hover": "var(--_solid-hover)",
            "--ai-color": "var(--_on)",
            "--ai-bd": "1px solid transparent",
          }
        : variant === "quiet"
          ? {
              "--ai-bg": "transparent",
              "--ai-hover": "transparent",
              "--ai-color": "var(--_text)",
              "--ai-hover-color": "var(--c-text)",
              "--ai-bd": "1px solid transparent",
            }
          : variant === "secondary"
            ? {

                "--ai-bg": "var(--_solid-2, transparent)",
                "--ai-hover": "var(--_solid-2-hover, var(--_tint))",
                "--ai-color": "var(--_on-2, var(--_text))",
                "--ai-bd": "1px solid var(--_bd-2, var(--_bd))",
              }
            : {
                
                "--ai-bg": "transparent",
                "--ai-hover": "var(--_tert-tint, var(--_tint))",
                "--ai-color": "var(--_tert-text, var(--_text))",
                "--ai-bd": "1px solid transparent",
              };

    const Comp = MantineActionIcon as ElementType;

    return (
      <Comp
        {...rest}
        ref={ref}
        component={as}
        variant={MANTINE_VARIANT[variant]}
        size={size}
        loading={loading}
        disabled={disabled}
        className={classes}
        style={{
          ...(accentVars as CSSProperties),
          
          ...({ "--ai-size": CONTROL_HEIGHT[size] } as CSSProperties),
          ...style,
        }}
      >
        {children}
      </Comp>
    );
  },
);
