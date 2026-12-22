import { useConfigNavSections } from "@editor/components/shared/config/configNavSections";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import type { SettingsNav } from "@editor/components/settings/settingsNavTypes";
import { BASE_SECTION_ALIASES } from "@editor/data/settingsAliases";

export type { SettingsNav };

export function useSettingsNav(onLeave: () => void): SettingsNav {
  const { config } = useAppConfig();
  const sections = useConfigNavSections(
    config?.isAdmin ?? false,
    config?.runningEE ?? false,
    config?.enableLogin ?? false,
    onLeave,
    config?.showSettingsWhenNoLogin ?? true,
  );
  return { sections, aliases: BASE_SECTION_ALIASES };
}
