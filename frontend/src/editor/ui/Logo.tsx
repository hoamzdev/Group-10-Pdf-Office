import type { CSSProperties } from "react";
import logoUrl from "@editor/assets/brand/modern-logo/logo.svg";
import wordmarkLightUrl from "@editor/assets/brand/modern-logo/HVHPDFLogoBlackText.svg";
import wordmarkDarkUrl from "@editor/assets/brand/modern-logo/HVHPDFLogoWhiteText.svg";

import "@editor/components/shared/BrandMark.css";
import "@editor/ui/Logo.css";

export type LogoVariant = "iconOnly" | "iconAndText" | "textOnly";

interface LogoProps {
  variant?: LogoVariant;
  
  orientation?: "horizontal" | "vertical";
  
  iconHeight?: string;
  
  textHeight?: string;
  
  gap?: string;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}

export function Logo({
  variant = "iconAndText",
  orientation = "horizontal",
  iconHeight = "1.75rem",
  textHeight = "1rem",
  gap = "0.5rem",
  className,
  style,
  alt = "HVH PDF",
}: LogoProps) {
  const showIcon = variant === "iconOnly" || variant === "iconAndText";
  const showText = variant === "textOnly" || variant === "iconAndText";

  const cls = [
    "sui-logo",
    orientation === "vertical" ? "sui-logo--vertical" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const layoutStyle: CSSProperties = {
    display: orientation === "vertical" ? "flex" : "inline-flex",
    flexDirection: orientation === "vertical" ? "column" : "row",
    alignItems: "center",
    gap,
  };

  return (
    <span className={cls} style={{ ...layoutStyle, ...style }}>
      {showIcon && (
        <img
          src={logoUrl}
          className="sui-logo__mark"
          alt={showText ? "" : alt}
          style={{
            height: iconHeight,
            width: iconHeight,
            objectFit: "contain",
            display: "block",
          }}
        />
      )}
      {showText && (
        <>
          <img
            className="sui-logo__wordmark sui-logo__wordmark--light"
            src={wordmarkLightUrl}
            alt={alt}
            width={240}
            height={52}
            style={{ height: textHeight }}
          />
          <img
            className="sui-logo__wordmark sui-logo__wordmark--dark"
            src={wordmarkDarkUrl}
            alt={alt}
            width={240}
            height={52}
            style={{ height: textHeight }}
          />
        </>
      )}
    </span>
  );
}
