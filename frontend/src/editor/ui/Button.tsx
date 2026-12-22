import { Button as MantineButton } from "@mantine/core";
import { forwardRef } from "react";
import { useTranslation } from "react-i18next";
import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  ElementType,
  ReactNode,
} from "react";
import {
  CONTROL_HEIGHT,
  CONTROL_PADDING,
  type ControlFontSize,
  type ControlPadding,
  resolveFontSize,
} from "@editor/ui/controlSizes";
import "@editor/ui/Button.css";

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "quiet";

export type ButtonAccent =
  | "default"
  | "neutral"
  | "brand"
  | "ai"
  | "premium"
  | "danger"
  | "success"
  | "warning";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export type ButtonFontSize = ControlFontSize;

export type ButtonJustify = "center" | "start" | "end" | "between";
export type ButtonShape = "default" | "circle" | "pill";

type ButtonOwnProps = {
  variant?: ButtonVariant;
  accent?: ButtonAccent;
  size?: ButtonSize;
  fat?: boolean;
  
  fontSize?: ButtonFontSize;
  
  p?: ControlPadding;
  
  px?: ControlPadding;
  
  py?: ControlPadding;
  justify?: ButtonJustify;
  shape?: ButtonShape;
  
  text?: ReactNode;
  leftSection?: ReactNode;
  rightSection?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
  
  hover?: boolean;
  overflow?: "wrap" | "hidden";
  
  as?: ElementType;
  style?: CSSProperties;
  children?: ReactNode;
};

export type ButtonProps = ButtonOwnProps &
  Omit<ComponentPropsWithoutRef<"button">, keyof ButtonOwnProps | "color"> & {
    href?: string;
    target?: string;
    rel?: string;
    htmlFor?: string;
  };

export interface ButtonGroupProps {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  orientation?: "horizontal" | "vertical";
  
  borderWidth?: number | string;
}

function ButtonGroup({
  children,
  className,
  style,
  orientation,
  borderWidth,
}: ButtonGroupProps) {
  return (
    <MantineButton.Group
      className={className}
      style={style}
      orientation={orientation}
      borderWidth={borderWidth}
    >
      {children}
    </MantineButton.Group>
  );
}

const FAT_HEIGHT = "2.75rem";
const FAT_PADDING_X = "lg" satisfies ControlPadding;

const MANTINE_VARIANT: Record<ButtonVariant, string> = {
  primary: "filled",
  secondary: "outline",
  tertiary: "subtle",
  quiet: "subtle",
};

const MANTINE_JUSTIFY: Record<ButtonJustify, string> = {
  center: "center",
  start: "flex-start",
  end: "flex-end",
  between: "space-between",
};

const ButtonRoot = forwardRef<HTMLButtonElement, ButtonProps>(
  function ButtonRoot(
    {
      variant = "primary",
      accent = "default",
      size = "sm",
      fat = false,
      fontSize,
      p,
      px,
      py,
      justify = "center",
      shape = "default",
      text,
      leftSection,
      rightSection,
      loading = false,
      fullWidth = false,
      hover = true,
      overflow = "wrap",
      as,
      disabled,
      className,
      style,
      children,
      ...rest
    },
    ref,
  ) {
    const { t } = useTranslation();
    const label = text ?? children;
    const hasLabel = label != null && label !== false && label !== "";

    const iconOnly =
      !hasLabel && !fullWidth && (!!leftSection || !!rightSection || loading);

    const fallbackLabel =
      !hasLabel && loading && !rest["aria-label"] && !rest["aria-labelledby"]
        ? t("common.loading", "Loading...")
        : undefined;

    const padX = px ?? p ?? (fat ? FAT_PADDING_X : undefined);
    const padY = py ?? p;

    const effectiveJustify =
      justify === "center" && hasLabel && !!leftSection && !!rightSection
        ? "between"
        : justify;

    const classes = [
      "sui-btn",
      `sui-acc-${accent}`,
      `sui-btn--${variant}`,
      iconOnly ? "sui-btn--icon" : "",
      fat ? "sui-btn--fat" : "",
      shape !== "default" ? `sui-btn--${shape}` : "",
      overflow === "wrap" ? "sui-btn--wrap" : "",
      !hover ? "sui-btn--no-hover" : "",
      className ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    const accentVars =
      variant === "primary"
        ? {
            "--button-bg": "var(--_solid)",
            "--button-hover": "var(--_solid-hover)",
            "--button-color": "var(--_on)",
            "--button-bd": "1px solid transparent",
          }
        : variant === "quiet"
          ? {
              "--button-bg": "transparent",
              "--button-hover": "transparent",
              "--button-color": "var(--_text)",
              "--button-hover-color": "var(--c-text)",
              "--button-bd": "1px solid transparent",
            }
          : variant === "secondary"
            ? {

                "--button-bg": "var(--_solid-2, transparent)",
                "--button-hover": "var(--_solid-2-hover, var(--_tint))",
                "--button-color": "var(--_on-2, var(--_text))",
                "--button-bd": "1px solid var(--_bd-2, var(--_bd))",
              }
            : {

                "--button-bg": "transparent",
                "--button-hover": "var(--_tert-tint, var(--_tint))",
                "--button-color": "var(--_tert-text, var(--_text))",
                "--button-bd": "1px solid transparent",
              };

    const Comp = MantineButton as ElementType;

    return (
      <Comp
        {...rest}
        aria-label={rest["aria-label"] ?? fallbackLabel}
        ref={ref}
        component={as}
        variant={MANTINE_VARIANT[variant]}
        size={size}
        justify={MANTINE_JUSTIFY[effectiveJustify]}
        leftSection={leftSection}
        rightSection={rightSection}
        loading={loading}
        fullWidth={fullWidth}
        disabled={disabled}
        className={classes}
        style={{
          ...(accentVars as CSSProperties),
          ...({
            "--button-height": fat ? FAT_HEIGHT : CONTROL_HEIGHT[size],
          } as CSSProperties),
          
          ...(fontSize
            ? ({
                "--button-fz": resolveFontSize(size, fontSize),
              } as CSSProperties)
            : {}),

          ...(padX
            ? ({ "--button-padding-x": CONTROL_PADDING[padX] } as CSSProperties)
            : {}),
          ...(padY
            ? ({ "--sui-btn-py": CONTROL_PADDING[padY] } as CSSProperties)
            : {}),
          
          ...(fat
            ? ({ fontWeight: "var(--font-weight-semibold)" } as CSSProperties)
            : {}),
          
          ...(iconOnly ? ({ "--button-padding-x": "0" } as CSSProperties) : {}),
          ...style,
        }}
      >
        {label}
      </Comp>
    );
  },
);

export const Button = Object.assign(ButtonRoot, { Group: ButtonGroup });
