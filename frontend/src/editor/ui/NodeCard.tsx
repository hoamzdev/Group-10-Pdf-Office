import type { HTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { Button } from "@editor/ui/Button";
import { IconBadge, type IconBadgeAccent } from "@editor/ui/IconBadge";
import "@editor/ui/Surface.css";
import "@editor/ui/NodeCard.css";

export type NodeCardTone = "default" | "warning";

export interface NodeCardProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title" | "onSelect"
> {
  
  icon: ReactNode;
  iconAccent?: IconBadgeAccent;
  title: ReactNode;
  
  detail?: ReactNode;
  tone?: NodeCardTone;
  selected?: boolean;
  
  onSelect?: (event: MouseEvent) => void;
  
  trailing?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function NodeCard({
  icon,
  iconAccent,
  title,
  detail,
  tone = "default",
  selected = false,
  onSelect,
  trailing,
  className,
  ref,
  ...rest
}: NodeCardProps) {
  return (
    <div
      {...rest}
      ref={ref}
      className={[
        "sui-surface",
        "sui-node-card",
        tone === "warning" ? "sui-node-card--warning" : "",
        selected ? "is-selected" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Button
        variant="quiet"
        className="sui-node-card__select"
        aria-pressed={onSelect ? selected : undefined}
        onClick={onSelect}
      >
        <IconBadge accent={iconAccent} size="sm">
          {icon}
        </IconBadge>
        <span className="sui-node-card__text">
          <span className="sui-node-card__title">{title}</span>
          {detail && <span className="sui-node-card__detail">{detail}</span>}
        </span>
      </Button>
      {trailing}
    </div>
  );
}
