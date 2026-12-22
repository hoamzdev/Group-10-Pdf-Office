import type { ElementType, ReactNode, HTMLAttributes } from "react";
import "@editor/ui/Stack.css";

export type StackGap =
  | "0"
  | "0_5"
  | "1"
  | "1_5"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "8";

export type StackAlign = "stretch" | "start" | "center" | "end" | "baseline";
export type StackJustify =
  | "start"
  | "center"
  | "end"
  | "between"
  | "around"
  | "evenly";

export interface StackProps extends HTMLAttributes<HTMLElement> {
  
  gap?: StackGap;
  align?: StackAlign;
  justify?: StackJustify;
  
  fill?: boolean;
  
  as?: ElementType;
  children?: ReactNode;
}

export function Stack({
  gap = "2",
  align,
  justify,
  fill,
  as,
  className,
  children,
  ...rest
}: StackProps) {
  const Tag: ElementType = as ?? "div";
  const classes = [
    "sui-stack",
    `sui-stack--gap-${gap}`,
    align ? `sui-stack--align-${align}` : "",
    justify ? `sui-stack--justify-${justify}` : "",
    fill ? "sui-stack--fill" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
