import { useState, useEffect } from "react";
import { useConfigNavSections as useProprietaryConfigNavSections } from "@editor/components/shared/config/configNavSections.proprietary";
import {
  ConfigNavSection,
  extendPreferences,
} from "@editor/components/shared/config/configNavSections.core";
import DesktopGeneralSection from "@editor/components/shared/config/configSections/GeneralSection";
import { connectionModeService } from "@editor/services/connectionModeService";

export type {
  ConfigNavSection,
  ConfigNavItem,
} from "@editor/components/shared/config/configNavSections.core";

export const useConfigNavSections = (
  isAdmin: boolean = false,
  runningEE: boolean = false,
  loginEnabled: boolean = false,
  onRequestClose: () => void = () => {},
  showSettingsWhenNoLogin: boolean = true,
): ConfigNavSection[] => {
  const [connectionMode, setConnectionMode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void connectionModeService.getCurrentMode().then(
      (mode) => {
        if (active) setConnectionMode(mode);
      },
      () => undefined,
    );
    const unsubscribe = connectionModeService.subscribeToModeChanges((config) =>
      setConnectionMode(config.mode),
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const isLocalMode = connectionMode === "local";

  const isSelfHostedMode = connectionMode === "selfhosted";
  const sections = extendPreferences(
    useProprietaryConfigNavSections(
      isAdmin,
      runningEE,
      loginEnabled,
      onRequestClose,
      showSettingsWhenNoLogin,
    ),
    {
      hideAdminBanner: !isSelfHostedMode,
    },
    DesktopGeneralSection,
  );

  if (isLocalMode) {
    const result: ConfigNavSection[] = [];
    if (sections.length > 0) result.push(sections[0]);
    return result;
  }

  const result: ConfigNavSection[] = [];

  if (sections.length > 0) result.push(sections[0]);

  for (const section of sections.slice(1)) {
    if (section.items.length === 0) continue;
    result.push(section);
  }

  return result;
};
