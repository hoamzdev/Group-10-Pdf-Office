import type { ReactNode } from "react";
import { Icon } from "@editor/ui/Icon";
import "@editor/ui/Collapsible.css";

export interface CollapsibleProps {
  
  open: boolean;
  onToggle: () => void;
  
  header: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Collapsible({
  open,
  onToggle,
  header,
  children,
  className,
}: CollapsibleProps) {
  return (
    <div
      className={["sui-collapsible", className ?? ""].filter(Boolean).join(" ")}
    >
      <button
        type="button"
        className="sui-collapsible__head"
        onClick={onToggle}
        aria-expanded={open}
      >
        <Icon
          name="chevron-down"
          size={16}
          strokeWidth={2}
          className="sui-collapsible__chevron"
        />
        {header}
      </button>
      <div className="sui-collapsible__body" data-open={open}>
        <div className="sui-collapsible__body-inner">{children}</div>
      </div>
    </div>
  );
}
