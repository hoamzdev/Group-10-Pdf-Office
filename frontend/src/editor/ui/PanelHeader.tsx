import type { CSSProperties, ReactNode } from "react";
import { ActionIcon, Menu } from "@mantine/core";
import { Icon } from "@editor/ui/Icon";
import type { IconBadgeAccent } from "@editor/ui/IconBadge";
import "@editor/ui/PanelHeader.css";

export interface PanelHeaderMenuItem {
  
  key?: string;
  
  icon?: ReactNode;
  label: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export interface PanelHeaderProps {
  
  icon: ReactNode;
  
  title: ReactNode;
  
  onClose?: () => void;
  
  closeLabel?: string;
  
  menuItems?: PanelHeaderMenuItem[];
  
  menuLabel?: string;
  
  accent?: IconBadgeAccent;
  
  loading?: boolean;
  
  actions?: ReactNode;
  
  barClassName?: string;
  
  className?: string;
}

export function PanelHeader({
  icon,
  title,
  onClose,
  closeLabel,
  menuItems,
  menuLabel,
  accent,
  loading = false,
  actions,
  barClassName,
  className,
}: PanelHeaderProps) {
  const hasMenu = menuItems != null && menuItems.length > 0;

  const iconStyle: CSSProperties | undefined = accent
    ? {
        color: `var(--color-${accent})`,
        background: `color-mix(in srgb, var(--color-${accent}) 14%, transparent)`,
      }
    : undefined;

  const barClasses = [
    "sui-panelhdr__bar",
    loading ? "sui-panelhdr__bar--loading" : "",
    barClassName ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const barBody = (
    <>
      <span className="sui-panelhdr__icon" style={iconStyle}>
        {icon}
        {loading && <span className="sui-panelhdr__dot" />}
      </span>
      <span className="sui-panelhdr__label">{title}</span>
      {actions != null && (
        <span className="sui-panelhdr__actions">{actions}</span>
      )}
      {hasMenu && (
        <Icon name="chevron-down" size={18} className="sui-panelhdr__chevron" />
      )}
    </>
  );

  return (
    <div
      className={["sui-panelhdr", className ?? ""].filter(Boolean).join(" ")}
    >
      {hasMenu ? (
        <Menu shadow="md" width={220} position="bottom-start" withinPortal>
          <Menu.Target>
            <button type="button" className={barClasses} aria-label={menuLabel}>
              {barBody}
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            {(menuItems ?? []).map((item, i) => (
              <Menu.Item
                key={item.key ?? i}
                leftSection={item.icon}
                onClick={item.onClick}
                disabled={item.disabled}
              >
                {item.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      ) : (
        <div className={barClasses}>{barBody}</div>
      )}

      {onClose && (
        <ActionIcon
          className="sui-panelhdr__close"
          variant="subtle"
          color="gray"
          radius="xl"
          size="md"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <Icon name="x" size={18} />
        </ActionIcon>
      )}
    </div>
  );
}
