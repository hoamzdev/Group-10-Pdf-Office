import React, { CSSProperties, useCallback, useMemo, useRef } from "react";
import { useAdjustFontSizeToFit } from "@editor/components/shared/fitText/textFit";

type FitTextProps = {
  text: string;
  fontSize?: number; 
  minimumFontScale?: number; 
  lines?: number; 
  className?: string;
  style?: CSSProperties;
  as?: "span" | "div";
  
  softBreakChars?: string | string[];
};

const FitText: React.FC<FitTextProps> = ({
  text,
  fontSize,
  minimumFontScale = 0.8,
  lines = 1,
  className,
  style,
  as = "span",
  softBreakChars = ["-", "_", "/"],
}) => {
  const ref = useRef<HTMLElement | null>(null);

  const setRef = useCallback((node: HTMLElement | null) => {
    ref.current = node;
  }, []);

  useAdjustFontSizeToFit(ref, {
    maxFontSizePx: fontSize,
    minFontScale: minimumFontScale,
    maxLines: lines,
    singleLine: lines === 1,
  });

  const ElementTag: React.ElementType = useMemo(() => as, [as]);

  const displayText = useMemo(() => {
    if (!text) return text;
    if (!lines || lines <= 1) return text;
    const chars = Array.isArray(softBreakChars)
      ? softBreakChars
      : [softBreakChars];
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(${chars.filter(Boolean).map(esc).join("|")})`, "g");
    return text.replace(re, `$1\u200B`);
  }, [text, lines, softBreakChars]);

  const clampStyles: CSSProperties = {
    
    whiteSpace: lines === 1 ? "nowrap" : "normal",
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: lines > 1 ? "-webkit-box" : undefined,
    WebkitBoxOrient: lines > 1 ? "vertical" : undefined,
    WebkitLineClamp: lines > 1 ? lines : undefined,
    
    wordBreak: lines > 1 ? "break-word" : "normal",
    overflowWrap: lines > 1 ? "break-word" : "normal",
    hyphens: lines > 1 ? "auto" : "manual",
    
    fontSize: fontSize ? `${fontSize}rem` : undefined,
  };

  return (
    <ElementTag
      ref={setRef}
      className={className}
      style={{ ...clampStyles, ...style }}
    >
      {displayText}
    </ElementTag>
  );
};

export default FitText;
