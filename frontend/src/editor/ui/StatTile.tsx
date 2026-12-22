import type { ReactNode } from "react";
import "@editor/ui/StatTile.css";

export type StatTileTone = "default" | "success" | "warning" | "danger";

export interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  
  tone?: StatTileTone;
  className?: string;
}

export function StatTile({
  label,
  value,
  tone = "default",
  className,
}: StatTileProps) {
  return (
    <div className={["sui-stat", className ?? ""].filter(Boolean).join(" ")}>
      <span className="sui-stat__label">{label}</span>
      <span
        className={
          "sui-stat__value" +
          (tone !== "default" ? ` sui-stat__value--${tone}` : "")
        }
      >
        {value}
      </span>
    </div>
  );
}
