import "@editor/ui/Skeleton.css";

export interface SkeletonProps {
  
  width?: string | number;
  
  height?: string | number;
  
  shape?: "text" | "rect" | "circle";
  
  lines?: number;
  className?: string;
}

export function Skeleton({
  width = "100%",
  height,
  shape = "text",
  lines = 1,
  className,
}: SkeletonProps) {
  const dim = (v: string | number | undefined) =>
    typeof v === "number" ? `${v}px` : v;

  if (shape === "text" && lines > 1) {
    return (
      <span
        className={["sui-skel-lines", className ?? ""]
          .filter(Boolean)
          .join(" ")}
      >
        {Array.from({ length: lines }).map((_, i) => (
          <span
            key={i}
            className="sui-skel sui-skel--text"
            style={{
              
              width: i === lines - 1 ? "70%" : (dim(width) ?? "100%"),
              height: dim(height) ?? "0.75rem",
            }}
          />
        ))}
      </span>
    );
  }

  return (
    <span
      className={["sui-skel", `sui-skel--${shape}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: dim(width),
        height:
          dim(height) ??
          (shape === "text" ? "0.75rem" : shape === "circle" ? "2rem" : "6rem"),
      }}
      aria-hidden
    />
  );
}
