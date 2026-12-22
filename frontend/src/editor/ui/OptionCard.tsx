import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Card, type CardProps } from "@editor/ui/Card";
import "@editor/ui/OptionCard.css";

export interface OptionCardProps {
  
  icon: ReactNode;
  title: ReactNode;
  
  description?: ReactNode;
  
  cta?: ReactNode;
  
  disabled?: boolean;
  note?: ReactNode;
  
  descriptionLines?: number;
  padding?: CardProps["padding"];
  
  onSelect?: () => void;
  className?: string;
}

export function OptionCard({
  icon,
  title,
  description,
  cta,
  disabled = false,
  note,
  descriptionLines = 3,
  padding,
  onSelect,
  className,
}: OptionCardProps) {
  const interactive = !disabled && !!onSelect;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect?.();
    }
  }

  return (
    <Card
      padding={padding}
      interactive={interactive}
      className={[
        "sui-option-card",
        disabled ? "sui-option-card--disabled" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ "--sui-option-card-lines": descriptionLines } as CSSProperties}
      onClick={interactive ? onSelect : undefined}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? onKeyDown : undefined}
      aria-disabled={disabled || undefined}
    >
      <div className="sui-option-card__head">
        <span className="sui-option-card__icon" aria-hidden>
          {icon}
        </span>
        <h3 className="sui-option-card__title">{title}</h3>
      </div>
      {description && <p className="sui-option-card__desc">{description}</p>}
      {(disabled ? note : cta) && (
        <span className="sui-option-card__foot">{disabled ? note : cta}</span>
      )}
    </Card>
  );
}
