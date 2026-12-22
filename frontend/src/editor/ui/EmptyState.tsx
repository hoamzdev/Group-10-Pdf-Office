import type { ReactNode } from "react";
import "@editor/ui/EmptyState.css";

export interface EmptyStateProps {
  
  eyebrow?: ReactNode;
  
  title: ReactNode;
  
  description?: ReactNode;
  
  icon?: ReactNode;
  
  actions?: ReactNode;
  
  size?: "compact" | "default";
  className?: string;
}

export function EmptyState({
  eyebrow,
  title,
  description,
  icon,
  actions,
  size = "default",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={["sui-empty", `sui-empty--${size}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {icon && (
        <div className="sui-empty__icon" aria-hidden>
          {icon}
        </div>
      )}
      {eyebrow && <div className="sui-empty__eyebrow">{eyebrow}</div>}
      <h2 className="sui-empty__title">{title}</h2>
      {description && <p className="sui-empty__copy">{description}</p>}
      {actions && <div className="sui-empty__actions">{actions}</div>}
    </div>
  );
}
