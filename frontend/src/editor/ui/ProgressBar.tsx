import "@editor/ui/ProgressBar.css";

export interface ProgressBarProps {
  
  value: number;
  
  height?: number;
  
  thresholded?: boolean;
  
  color?: string;
  className?: string;
  
  label: string;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

export function ProgressBar({
  value,
  height = 6,
  thresholded = false,
  color,
  className,
  label,
}: ProgressBarProps) {
  const v = clamp01(value);
  let fill = color;
  if (!fill) {

    if (thresholded) {
      fill =
        v >= 0.96
          ? "linear-gradient(90deg, var(--color-red), color-mix(in srgb, var(--color-red) 70%, white))"
          : v >= 0.8
            ? "linear-gradient(90deg, var(--color-amber), color-mix(in srgb, var(--color-amber) 70%, white))"
            : "linear-gradient(90deg, var(--c-primary), color-mix(in srgb, var(--c-primary) 70%, white))";
    } else {
      fill =
        "linear-gradient(90deg, var(--c-primary), color-mix(in srgb, var(--c-primary) 70%, white))";
    }
  }
  return (
    <div
      className={["sui-progress", className ?? ""].filter(Boolean).join(" ")}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="sui-progress__fill"
        style={{ width: `${v * 100}%`, background: fill }}
      />
    </div>
  );
}
