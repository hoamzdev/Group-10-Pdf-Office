import "@editor/ui/SectionDivider.css";

export interface SectionDividerProps {
  
  spacing?: number;
  className?: string;
}

export function SectionDivider({
  spacing = 12,
  className,
}: SectionDividerProps) {
  return (
    <div
      className={["sui-divider", className ?? ""].filter(Boolean).join(" ")}
      style={{ margin: `${spacing}px 0` }}
      role="separator"
    />
  );
}
