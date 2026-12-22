import {
  type ToolPanelMode,
  DEFAULT_TOOL_PANEL_MODE,
} from "@editor/constants/toolPanel";

export type PdfRenderMode = "normal" | "dark" | "sepia";

export type StartupView = "tools" | "read";

export type ViewerZoomSetting =
  | "auto"
  | "fitWidth"
  | "fitPage"
  | "50"
  | "75"
  | "100"
  | "125"
  | "150"
  | "200";

export interface UserPreferences {
  autoUnzip: boolean;
  autoUnzipFileLimit: number;
  defaultToolPanelMode: ToolPanelMode;
  defaultStartupView: StartupView;
  defaultViewerZoom: ViewerZoomSetting;
  toolPanelModePromptSeen: boolean;
  hasSelectedToolPanelMode: boolean;
  showLegacyToolDescriptions: boolean;
  hasCompletedOnboarding: boolean;
  hasSeenIntroOnboarding: boolean;
  hasSeenCookieBanner: boolean;
  hasDismissedFeedbackTag: boolean;
  hideUnavailableTools: boolean;
  hideUnavailableConversions: boolean;
  pdfRenderMode: PdfRenderMode;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  autoUnzip: true,
  autoUnzipFileLimit: 4,
  defaultToolPanelMode: DEFAULT_TOOL_PANEL_MODE,
  defaultStartupView: "tools",
  defaultViewerZoom: "auto",
  toolPanelModePromptSeen: false,
  hasSelectedToolPanelMode: false,
  showLegacyToolDescriptions: false,
  hasCompletedOnboarding: false,
  hasSeenIntroOnboarding: false,
  hasSeenCookieBanner: false,
  hasDismissedFeedbackTag: false,
  hideUnavailableTools: false,
  hideUnavailableConversions: false,
  pdfRenderMode: "normal",
};

const STORAGE_KEY = "hvhpdf_preferences";

class PreferencesService {
  private serverDefaults: Partial<UserPreferences> = {};

  private serverDefaultsInstalled = false;

  setServerDefaults(defaults: Partial<UserPreferences>): void {
    this.serverDefaults = defaults;
    this.serverDefaultsInstalled = true;
  }

  hasServerDefaults(): boolean {
    return this.serverDefaultsInstalled;
  }

  clearServerDefaults(): void {
    this.serverDefaults = {};
    this.serverDefaultsInstalled = false;
  }

  hasStoredPreference<K extends keyof UserPreferences>(key: K): boolean {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return false;
      const preferences = JSON.parse(stored) as Partial<UserPreferences>;
      return key in preferences && preferences[key] !== undefined;
    } catch {
      return false;
    }
  }

  getPreference<K extends keyof UserPreferences>(key: K): UserPreferences[K] {
    
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const preferences = JSON.parse(stored) as Partial<UserPreferences>;
        if (key in preferences && preferences[key] !== undefined) {
          return preferences[key];
        }
      }
    } catch (error) {
      console.error("Error reading preference:", key, error);
    }
    
    if (key in this.serverDefaults && this.serverDefaults[key] !== undefined) {
      return this.serverDefaults[key];
    }
    return DEFAULT_PREFERENCES[key];
  }

  setPreference<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K],
  ): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const preferences = stored ? JSON.parse(stored) : {};
      preferences[key] = value;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch (error) {
      console.error("Error writing preference:", key, error);
    }
  }

  getAllPreferences(): UserPreferences {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const preferences = JSON.parse(stored) as Partial<UserPreferences>;
        
        return {
          ...DEFAULT_PREFERENCES,
          ...this.serverDefaults,
          ...preferences,
        };
      }
    } catch (error) {
      console.error("Error reading preferences", error);
    }
    
    return { ...DEFAULT_PREFERENCES, ...this.serverDefaults };
  }

  clearAllPreferences(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Error clearing preferences:", error);
      throw error;
    }
  }
}

export const preferencesService = new PreferencesService();
