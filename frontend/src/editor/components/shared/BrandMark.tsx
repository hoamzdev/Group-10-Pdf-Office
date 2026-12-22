import logoUrl from "@editor/assets/brand/modern-logo/logo512.png";
import "@editor/components/shared/BrandMark.css";

interface BrandMarkProps {
  
  height?: string;
  className?: string;
}

export function BrandMark({ height = "1.6rem", className }: BrandMarkProps) {
  return (
    <img
      src={logoUrl}
      alt="HVH PDF"
      className={`sui-brandmark${className ? ` ${className}` : ""}`}
      style={{
        height,
        width: height,
        objectFit: "contain",
        display: "block",
      }}
    />
  );
}
