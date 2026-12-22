import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@editor/components/shared/config/SettingsCard";
import { HotkeysCard } from "@editor/components/shared/config/configSections/preferences/HotkeysCard";
import type {
  DesktopInstall,
  DesktopUpdateModeControl,
} from "@editor/components/shared/config/configSections/preferences/preferencesCardProps";
import "@editor/components/shared/config/configSections/preferences/PreferencesSection.css";

export interface PreferencesSectionProps {
  
  hideAdminBanner?: boolean;
  
  hideUpdateSection?: boolean;
  desktopInstall?: DesktopInstall;
  desktopUpdateMode?: DesktopUpdateModeControl;
  
  accountSlot?: ReactNode;
}

function focusIsHotkeys(): boolean {
  const anchor = window.location.hash.replace(/^#/, "");
  return anchor === "hotkeys" || anchor.startsWith("setting-hotkeys");
}

export default function PreferencesSection({
  accountSlot,
}: PreferencesSectionProps) {
  const { t } = useTranslation();
  const startHotkeysOpen = focusIsHotkeys();

  return (
    <div className="settings-section-container">
      <div className="preferences-section">
        {accountSlot}

        <SettingsCard
          id="hotkeys"
          title={t("settings.hotkeys.title", "Keyboard Shortcuts")}
          description={t(
            "settings.hotkeys.description",
            'Customize keyboard shortcuts for quick tool access. Click "Change shortcut" and press a new key combination. Press Esc to cancel.',
          )}
          
          defaultCollapsed={!startHotkeysOpen}
          lazy
        >
          <HotkeysCard />
        </SettingsCard>
      </div>
    </div>
  );
}
