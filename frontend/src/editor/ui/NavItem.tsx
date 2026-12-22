import type { ReactNode } from "react";
import "@editor/ui/NavItem.css";

export type NavItemAccent = "blue" | "purple" | "green" | "amber" | "red";

export interface NavItemProps {
  
  id: string;
  label: string;
  icon?: ReactNode;
  
  isActive?: boolean;
  
  accent?: NavItemAccent;
  
  trailing?: ReactNode;
  onClick?: (id: string) => void;
  className?: string;
}

export function NavItem({
  id,
  label,
  icon,
  isActive,
  accent,
  trailing,
  onClick,
  className,
}: NavItemProps) {
  return (
    <button
      type="button"
      onClick={() => onClick?.(id)}
      className={[
        "sui-navitem",
        isActive ? "is-active" : "",
        accent ? "sui-navitem--accent" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-accent={accent}
      aria-current={isActive ? "page" : undefined}
      aria-label={label}
    >
      {icon && (
        <span className="sui-navitem__icon" aria-hidden>
          {icon}
        </span>
      )}
      <span className="sui-navitem__label">{label}</span>
      {trailing && <span className="sui-navitem__trailing">{trailing}</span>}
    </button>
  );
}
