import type { ReactNode } from "react";
import "@editor/ui/Surface.css";
import "@editor/ui/MetricCard.css";

export type DeltaDirection = "up" | "down" | "flat";

export interface MetricCardProps {
  label: string;
  value: string | number;
  
  description?: string;
  
  delta?: number;
  
  deltaDirection?: DeltaDirection;
  
  emphasis?: "default" | "primary";
  
  size?: "sm" | "md";
  
  icon?: ReactNode;
  onClick?: () => void;
  className?: string;
}

function inferDirection(delta?: number): DeltaDirection {
  if (delta === undefined || delta === 0) return "flat";
  return delta > 0 ? "up" : "down";
}

function formatDelta(delta: number) {
  const pct = Math.round(Math.abs(delta) * 100);
  return `${pct}%`;
}

export function MetricCard({
  label,
  value,
  description,
  delta,
  deltaDirection,
  emphasis = "default",
  size = "md",
  icon,
  onClick,
  className,
}: MetricCardProps) {
  const dir = deltaDirection ?? inferDirection(delta);
  const interactive = !!onClick;

  const classes = [
    "sui-surface",
    "sui-metric",
    `sui-metric--${size}`,
    emphasis === "primary" ? "sui-metric--primary" : "",
    interactive ? "sui-metric--interactive" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const body = (
    <>
      <div className="sui-metric__header">
        <span className="sui-metric__label">{label}</span>
        {icon && (
          <span className="sui-metric__icon" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <div className="sui-metric__value">{value}</div>
      {(delta !== undefined || description) && (
        <div className="sui-metric__footer">
          {delta !== undefined && (
            <span className={`sui-metric__delta sui-metric__delta--${dir}`}>
              <span className="sui-metric__delta-arrow" aria-hidden>
                {dir === "up" ? "↑" : dir === "down" ? "↓" : "·"}
              </span>
              {formatDelta(delta)}
            </span>
          )}
          {description && (
            <span className="sui-metric__desc">{description}</span>
          )}
        </div>
      )}
    </>
  );

  if (interactive) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {body}
      </button>
    );
  }

  return <div className={classes}>{body}</div>;
}
