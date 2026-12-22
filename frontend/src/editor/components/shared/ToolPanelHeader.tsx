import type { ReactNode } from "react";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import "@editor/components/shared/ToolPanelHeader.css";

export interface ToolPanelHeaderProps {
  
  icon: ReactNode;
  
  title: ReactNode;
  
  onClose?: () => void;
  
  closeLabel?: string;
}

export function ToolPanelHeader({
  icon,
  title,
  onClose,
  closeLabel,
}: ToolPanelHeaderProps) {
  return (
    <div className="sui-panelhdr">
      <div className="sui-panelhdr__bar">
        <span className="sui-panelhdr__icon">{icon}</span>
        <span className="sui-panelhdr__label">{title}</span>
      </div>
      {onClose && (
        <ActionIcon
          className="sui-panelhdr__close"
          variant="tertiary"
          accent="neutral"
          shape="circle"
          size="md"
          onClick={onClose}
          aria-label={closeLabel ?? ""}
        >
          <Icon name="x" size={18} />
        </ActionIcon>
      )}
    </div>
  );
}
