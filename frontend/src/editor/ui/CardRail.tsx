import type {
  CSSProperties,
  ElementType,
  HTMLAttributes,
  ReactNode,
} from "react";
import type { StackGap } from "@editor/ui/Stack";
import "@editor/ui/CardRail.css";

export interface CardRailProps extends HTMLAttributes<HTMLElement> {
  
  gap?: StackGap;
  
  itemWidth?: string;
  
  itemHeight?: string;
  as?: ElementType;
  children?: ReactNode;
}

export function CardRail({
  gap = "3",
  itemWidth,
  itemHeight,
  as,
  className,
  style,
  children,
  ...rest
}: CardRailProps) {
  const Tag: ElementType = as ?? "div";
  const vars = {
    ...(itemWidth ? { "--sui-card-rail-item-w": itemWidth } : {}),
    ...(itemHeight ? { "--sui-card-rail-item-h": itemHeight } : {}),
    ...style,
  } as CSSProperties;
  const classes = [
    "sui-card-rail",
    `sui-card-rail--gap-${gap}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag className={classes} style={vars} {...rest}>
      {children}
    </Tag>
  );
}
