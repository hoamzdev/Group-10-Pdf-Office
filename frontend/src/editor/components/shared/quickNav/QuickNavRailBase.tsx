import { Fragment, type ReactNode, type ReactElement, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "@editor/components/shared/Tooltip";
import "@editor/components/shared/quickNav/QuickNavRail.css";

export type QuickNavTarget = "reader" | "editor" | "files" | "processor";

export interface QuickNavEntry {
  id: string;
  label: string;
  icon: ReactNode;
  
  current?: boolean;
  
  pressed?: boolean;
  
  disabled?: boolean;
  reason?: string;
  badge?: number;
  
  badgeMax?: number | null;
  
  expanded?: boolean;
  controls?: string;
  
  badgeTone?: "danger" | "warning";
  
  testId?: string;
  
  tourId?: string;
  onClick: () => void;
  
  wrap?: (button: ReactElement<{ onClick: () => void }>) => ReactNode;
}

export interface QuickNavRailBaseProps {
  
  groups: QuickNavEntry[][];
  footer?: ReactNode;
}

export function RailButton({
  label,
  icon,
  pressed,
  disabled,
  reason,
  badge,
  badgeMax = 9,
  badgeTone = "danger",
  current,
  expanded,
  controls,
  testId,
  tourId,
  onClick,
  ref,
  "aria-haspopup": popupRole,
  "aria-controls": popupControls,
}: Omit<QuickNavEntry, "id"> & {
  ref?: Ref<HTMLButtonElement>;
  "aria-haspopup"?: "menu" | "dialog";
  "aria-controls"?: string;
}) {
  return (
    <Tooltip
      content={disabled && reason ? `${label} — ${reason}` : label}
      position="right"
      arrow
      containerStyle={{ pointerEvents: "none" }}
    >
      <button
        ref={ref}
        type="button"
        className="quick-nav-rail-item"
        aria-pressed={pressed}
        aria-current={current ? "true" : undefined}
        aria-label={label}
        aria-haspopup={
          popupRole ?? (expanded === undefined ? undefined : "dialog")
        }
        aria-expanded={expanded}
        aria-controls={
          popupControls ?? (expanded === undefined ? undefined : controls)
        }
        
        aria-disabled={disabled || undefined}
        data-testid={testId}
        data-tour={tourId}
        onClick={disabled ? undefined : onClick}
      >
        {icon}
        {badge !== undefined && badge > 0 && (
          <span
            className="quick-nav-rail-badge"
            data-tone={badgeTone}
            aria-hidden="true"
          >
            {badgeMax !== null && badge > badgeMax ? `${badgeMax}+` : badge}
          </span>
        )}
      </button>
    </Tooltip>
  );
}

export function QuickNavRailBase({ groups, footer }: QuickNavRailBaseProps) {
  const { t } = useTranslation();
  const populated = groups.filter((entries) => entries.length > 0);
  return (
    <nav
      className="quick-nav-rail"
      aria-label={t("quickNav.landmark", "Quick navigation")}
    >
      {populated.map((group, index) => (
        <div className="quick-nav-rail-group" key={group[0].id}>
          {index > 0 && <hr className="quick-nav-rail-divider" />}
          {group.map((entry) => (
            <Fragment key={entry.id}>
              {entry.wrap ? (
                entry.wrap(<RailButton {...entry} />)
              ) : (
                <RailButton {...entry} />
              )}
            </Fragment>
          ))}
        </div>
      ))}
      {footer}
    </nav>
  );
}
