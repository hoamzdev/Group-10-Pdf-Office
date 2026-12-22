import type { HTMLAttributes, ReactNode } from "react";
import "@editor/ui/Surface.css";
import "@editor/ui/Card.css";

export type CardAccent =
  | "default"
  | "premium"
  | "danger"
  | "success"
  | "warning";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  
  accent?: CardAccent;
  
  padding?: "none" | "tight" | "default" | "loose";
  
  interactive?: boolean;
  children?: ReactNode;
}

export function Card({
  accent,
  padding = "default",
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      {...rest}
      className={[
        "sui-surface",
        "sui-card",
        `sui-card--pad-${padding}`,
        accent ? `sui-card--accent-${accent}` : "",
        interactive ? "sui-card--interactive" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}
