import "@editor/ui/Spinner.css";

export type SpinnerSize = "xs" | "sm" | "md" | "lg";

export interface SpinnerProps {
  size?: SpinnerSize;
  
  label?: string;
  className?: string;
}

export function Spinner({ size = "md", label, className }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      aria-busy="true"
      className={["sui-spinner", `sui-spinner--${size}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
