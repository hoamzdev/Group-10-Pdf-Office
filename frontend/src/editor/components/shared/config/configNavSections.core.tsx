import { isValidElement, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import PreferencesSection, {
  type PreferencesSectionProps,
} from "@editor/components/shared/config/configSections/preferences/PreferencesSection";
import type {
  ConfigNavItem,
  ConfigNavSection,
} from "@editor/components/shared/config/types";

export type { ConfigNavItem, ConfigNavSection };

export interface ConfigColors {
  navBg: string;
  sectionTitle: string;
  navItem: string;
  navItemActive: string;
  navItemActiveBg: string;
  contentBg: string;
  headerBorder: string;
}

export const PREFERENCES_ITEM_KEY = "general";

export function createPreferencesNavSection(
  t: TFunction<"translation", undefined>,
  props: PreferencesSectionProps = {},
): ConfigNavSection {
  return {
    id: "preferences",
    title: t("settings.preferences.title", "Preferences"),
    items: [
      {
        key: PREFERENCES_ITEM_KEY,
        label: t("settings.general.title", "General"),
        description: t(
          "settings.preferences.description",
          "Customize the editor and configure your AI provider.",
        ),
        icon: "sliders-horizontal",
        component: <PreferencesSection {...props} />,
      },
    ],
  };
}

export function extendPreferences(
  sections: ConfigNavSection[],
  extra: PreferencesSectionProps,
  Page?: ComponentType<PreferencesSectionProps>,
): ConfigNavSection[] {
  return sections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      if (item.key !== PREFERENCES_ITEM_KEY) return item;
      const current = isValidElement<PreferencesSectionProps>(item.component)
        ? item.component
        : null;
      const Component =
        Page ??
        (current?.type as ComponentType<PreferencesSectionProps> | undefined) ??
        PreferencesSection;
      return {
        ...item,
        component: <Component {...current?.props} {...extra} />,
      };
    }),
  }));
}

export const useConfigNavSections = (
  _isAdmin: boolean = false,
  _runningEE: boolean = false,
  _loginEnabled: boolean = false,
  _onRequestClose: () => void = () => {},
  _showSettingsWhenNoLogin: boolean = true,
): ConfigNavSection[] => {
  const { t } = useTranslation();

  return [createPreferencesNavSection(t)];
};
