import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import "@editor/ui/CarouselDots.css";

export type CarouselDotsTone = "default" | "onImage";

export interface CarouselDotsProps {
  
  count: number;
  
  activeIndex: number;
  
  onSelect?: (index: number) => void;
  
  label?: string;
  
  dotLabel?: (index: number) => string;
  tone?: CarouselDotsTone;
  className?: string;
  style?: CSSProperties;
}

export function CarouselDots({
  count,
  activeIndex,
  onSelect,
  label,
  dotLabel,
  tone = "default",
  className,
  style,
}: CarouselDotsProps) {
  const { t } = useTranslation();
  const classes = [
    "sui-carousel-dots",
    `sui-carousel-dots--${tone}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} style={style} role="group" aria-label={label}>
      {Array.from({ length: Math.max(0, count) }).map((_, i) => {
        const active = i === activeIndex;
        return (
          <button
            key={i}
            type="button"
            className={"sui-carousel-dots__dot" + (active ? " is-active" : "")}
            aria-current={active ? "true" : undefined}
            aria-label={
              dotLabel
                ? dotLabel(i)
                : t("common.goToSlide", "Go to slide {{number}}", {
                    number: i + 1,
                  })
            }
            onClick={onSelect ? () => onSelect(i) : undefined}
          />
        );
      })}
    </div>
  );
}
