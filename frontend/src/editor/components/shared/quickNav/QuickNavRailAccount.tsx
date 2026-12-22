import { useTranslation } from "react-i18next";
import { Tooltip } from "@editor/components/shared/Tooltip";
import { Icon } from "@editor/ui/Icon";
import type { QuickNavIdentity } from "@editor/contexts/QuickNavHostContext";
import "./QuickNavRailAccount.css";
export interface QuickNavRailAccountProps {
  onOpen: () => void;
  identity?: QuickNavIdentity | null;
  active?: boolean;
}
export function QuickNavRailAccount({
  onOpen,
  active = false,
}: QuickNavRailAccountProps) {
  const { t } = useTranslation();
  const label = t("settings.title", "Settings");
  return (
    <div className="quick-nav-rail-account" data-active={active || undefined}>
      <Tooltip content={label} position="right" arrow>
        <button
          type="button"
          className="quick-nav-settings-button"
          onClick={onOpen}
          data-testid="config-button"
          data-tour="config-button"
          aria-label={label}
          aria-current={active ? "page" : undefined}
        >
          <Icon name="settings" size={21} />
        </button>
      </Tooltip>
    </div>
  );
}
