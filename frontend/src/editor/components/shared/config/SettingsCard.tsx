import { useState, type ReactNode } from "react";
import { Icon } from "@editor/ui/Icon";
import { InfoTooltip } from "@editor/ui/InfoTooltip";
import "@editor/components/shared/config/SettingsCard.css";

export interface SettingsCardProps {
  
  id: string;
  title: string;
  
  description?: ReactNode;
  
  badge?: ReactNode;
  
  defaultCollapsed?: boolean;
  
  lazy?: boolean;
  children: ReactNode;
}

export function SettingsCard({
  id,
  title,
  description,
  badge,
  defaultCollapsed = false,
  lazy = false,
  children,
}: SettingsCardProps) {
  const [open, setOpen] = useState(!defaultCollapsed);
  const [everOpened, setEverOpened] = useState(!defaultCollapsed);

  return (
    <section className="settings-card" data-open={open || undefined}>
      <h2 className="settings-card__heading">
        <button
          type="button"
          id={id}
          className="settings-card__toggle"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => {
            setOpen((wasOpen) => !wasOpen);
            setEverOpened(true);
          }}
        >
          <Icon
            name="chevron-down"
            size={16}
            className="settings-card__chevron"
          />
          <span className="settings-card__title">{title}</span>
        </button>
        {badge}
        {/* Outside the toggle: InfoTooltip is a button, and buttons do not nest. */}
        {description && <InfoTooltip label={description} position="right" />}
      </h2>
      <div id={`${id}-panel`} className="settings-card__panel" hidden={!open}>
        {lazy && !everOpened ? null : children}
      </div>
    </section>
  );
}
