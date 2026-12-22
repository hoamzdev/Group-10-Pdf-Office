import { NavKey } from "@editor/components/shared/config/types";

export interface SettingsSectionEntry {
  
  key: NavKey;
  
  labelKey: string;
  
  labelFallback: string;
  
  groupLabelKey?: string;
  groupLabelFallback?: string;
  
  keywords?: string[];
  
  requiresLogin?: boolean;
  
  adminArea?: boolean;
  
  requiresAccount?: boolean;
  
  requiresPortalAccess?: boolean;
}

export const SETTINGS_SECTION_REGISTRY: SettingsSectionEntry[] = [
  {
    key: "general",
    labelKey: "settings.general.title",
    labelFallback: "General",
    keywords: [
      "theme",
      "language",
      "appearance",
      "preferences",
      "startup",
      "hotkey",
      "shortcut",
      "keybinding",
      "keyboard",
    ],
    groupLabelKey: "settings.preferences.title",
    groupLabelFallback: "Preferences",
  },
];
