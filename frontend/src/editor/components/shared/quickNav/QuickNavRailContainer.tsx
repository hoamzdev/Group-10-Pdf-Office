import { useTranslation } from "react-i18next";
import { NavSurface } from "@editor/ui/NavSurface";
import { Icon } from "@editor/ui/Icon";
import { QuickNavBrand } from "@editor/components/shared/quickNav/QuickNavBrand";
import type { QuickNavIdentity } from "@editor/contexts/QuickNavHostContext";
import {
  QuickNavRailBase,
  RailButton,
  type QuickNavRailBaseProps,
} from "@editor/components/shared/quickNav/QuickNavRailBase";
import { QuickNavRailAccount } from "@editor/components/shared/quickNav/QuickNavRailAccount";
import "@editor/components/shared/quickNav/QuickNavRailContainer.css";

export type {
  QuickNavEntry,
  QuickNavTarget,
} from "@editor/components/shared/quickNav/QuickNavRailBase";

export interface QuickNavRailContainerProps extends Omit<
  QuickNavRailBaseProps,
  "footer"
> {
  
  onOpenAccount?: () => void;
  
  accountActive?: boolean;
  
  onInvite?: () => void;
  onToggleNotifications?: () => void;
  notificationsOpen?: boolean;
  identity?: QuickNavIdentity | null;
  onReturnHome: () => void;
}

export function QuickNavRailContainer({
  onOpenAccount,
  accountActive = false,
  onInvite,
  onToggleNotifications: _onToggleNotifications,
  notificationsOpen: _notificationsOpen,
  identity = null,
  onReturnHome,
  ...railProps
}: QuickNavRailContainerProps) {
  const { t } = useTranslation();
  return (
    <div className="quick-nav-rail-container">
      <QuickNavBrand onReturnHome={onReturnHome} />
      <NavSurface className="quick-nav-rail-surface">
        <QuickNavRailBase
          {...railProps}
          footer={
            
            <div className="quick-nav-rail-footer">
              {onInvite && (
                <RailButton
                  label={t("quickNav.invite", "Invite")}
                  icon={<Icon name="user-plus" size="1.125rem" />}
                  onClick={onInvite}
                />
              )}
              {onOpenAccount && (
                <QuickNavRailAccount
                  onOpen={onOpenAccount}
                  identity={identity}
                  active={accountActive}
                />
              )}
            </div>
          }
        />
      </NavSurface>
    </div>
  );
}
