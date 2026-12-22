import type { ReactNode } from "react";
import "@editor/ui/Surface.css";
import "@editor/ui/MetricStrip.css";

export interface MetricStripProps {
  children: ReactNode;
  layout?: "grid" | "row";
  leading?: ReactNode;
  className?: string;
}

export function MetricStrip({
  children,
  layout = "grid",
  leading,
  className,
}: MetricStripProps) {
  const classes = [
    layout === "row" ? "sui-surface" : "",
    "sui-metric-strip",
    `sui-metric-strip--${layout}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={classes}>
      {layout === "row" && leading != null && (
        <div className="sui-metric-strip__leading">{leading}</div>
      )}
      {children}
    </div>
  );
}
