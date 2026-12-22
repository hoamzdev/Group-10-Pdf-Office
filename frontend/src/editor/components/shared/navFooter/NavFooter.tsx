import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "@mantine/core";
import { Icon } from "@editor/ui/Icon";
import { Avatar, NavSurface } from "@editor/ui";
import { BrandMark } from "@editor/components/shared/BrandMark";
import { type AppSwitchTarget } from "@editor/components/shared/AppSwitch";
import {
  NavFooterCreditsRow,
  type NavFooterCredits,
} from "@editor/components/shared/navFooter/NavFooterCreditsRow";
import "@editor/components/shared/navFooter/NavFooter.css";
import { PrivateContent } from "@editor/components/shared/PrivateContent";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

export interface NavFooterAppLink {
  
  app: AppSwitchTarget;
  onOpen: () => void;
}

export interface NavFooterProps {
  
  displayName: string;
  
  profilePictureUrl?: string | null;
  
  onOpenSettings?: () => void;
  
  credits?: NavFooterCredits | null;
  
  onOpenPlan?: () => void;
  
  otherApp?: NavFooterAppLink | null;
  
  accountExtras?: ReactNode;
  
  showAccount?: boolean;
  
  collapsed?: boolean;
  className?: string;
}

let hasPlayedEnter = false;

export function NavFooter({
  displayName,
  profilePictureUrl,
  onOpenSettings,
  credits,
  onOpenPlan,
  otherApp,
  accountExtras,
  showAccount = true,
  collapsed = false,
  className,
}: NavFooterProps) {
  const { t } = useTranslation();
  const [animate] = useState(() => {
    if (hasPlayedEnter) return false;
    hasPlayedEnter = true;
    return true;
  });

  const settingsLabel = t("fileSidebar.openSettings", "Open settings");
  const accountLabel = onOpenSettings
    ? `${displayName} - ${settingsLabel}`
    : displayName;

  const rows: Array<{ key: string; node: ReactNode }> = [];

  if (accountExtras) rows.push({ key: "extras", node: accountExtras });

  if (credits) {
    rows.push({
      key: "credits",
      node: (
        <NavFooterCreditsRow
          credits={credits}
          collapsed={collapsed}
          label={t("navFooter.credits.label", "Free credits")}
          onOpen={onOpenPlan}
        />
      ),
    });
  }

  if (otherApp) {
    rows.push({
      key: "switch",
      node: (
        <Tooltip
          label={openAppLabel(otherApp.app, t)}
          position="right"
          withinPortal
          disabled={!collapsed}
        >
          <button
            type="button"
            className="nav-footer__row"
            onClick={() => otherApp.onOpen()}
            
            aria-label={openAppLabel(otherApp.app, t)}
          >
            <span className="nav-footer__row-icon" aria-hidden>
              <BrandMark height="1.125rem" />
            </span>
            {!collapsed && (
              <>
                <span className="nav-footer__row-label">
                  {openAppLabel(otherApp.app, t)}
                </span>
                {/* "Takes you there", not "opens a new tab" — both apps are
                    one SPA, so this navigates in place. */}
                <span className="nav-footer__trailing" aria-hidden>
                  <Icon name="arrow-right" size={"1rem"} />
                </span>
              </>
            )}
          </button>
        </Tooltip>
      ),
    });
  }

  if (showAccount) {
    rows.push({
      key: "account",
      node: (
        <Tooltip
          label={<PrivateContent>{accountLabel}</PrivateContent>}
          position="right"
          withinPortal
          disabled={!collapsed}
        >
          <button
            type="button"
            className={`nav-footer__row nav-footer__account ${privateContentClassName}`}
            
            onClick={onOpenSettings ? () => onOpenSettings() : undefined}
            disabled={!onOpenSettings}
            data-testid={onOpenSettings ? "config-button" : undefined}
            data-tour={onOpenSettings ? "config-button" : undefined}
            aria-label={accountLabel}
          >
            {/* Decorative: the button's own label already names the account. */}
            <span aria-hidden>
              <Avatar
                size="sm"
                name={displayName}
                src={profilePictureUrl ?? undefined}
              />
            </span>
            {!collapsed && (
              <span className="nav-footer__row-label sidebar-content-fade">
                {displayName}
              </span>
            )}
            {onOpenSettings && !collapsed && (
              <span className="nav-footer__trailing" aria-hidden>
                <Icon name="settings" size={"1.1rem"} />
              </span>
            )}
          </button>
        </Tooltip>
      ),
    });
  }

  if (rows.length === 0) return null;

  return (
    <NavSurface
      className={["nav-footer", className ?? ""].filter(Boolean).join(" ")}
      data-collapsed={collapsed || undefined}
      data-animate={animate || undefined}
    >
      {rows.map((row) => (
        <div key={row.key} className="nav-footer__slot">
          {row.node}
        </div>
      ))}
    </NavSurface>
  );
}

function openAppLabel(
  app: AppSwitchTarget,
  t: (key: string, fallback: string) => string,
): string {
  return app === "editor"
    ? t("navFooter.openEditor", "Open PDF Editor")
    : t("navFooter.openProcessor", "Open PDF Processor");
}
