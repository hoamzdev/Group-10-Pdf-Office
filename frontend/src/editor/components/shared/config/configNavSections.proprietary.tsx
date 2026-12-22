import React from "react";
import { useTranslation } from "react-i18next";
import {
  useConfigNavSections as useCoreConfigNavSections,
  extendPreferences,
  ConfigNavSection,
} from "@editor/components/shared/config/configNavSections.core";
import { AiSettingsCard } from "@editor/components/shared/config/configSections/preferences/AiSettingsCard";

export const useConfigNavSections = (
  isAdmin: boolean = false,
  runningEE: boolean = false,
  loginEnabled: boolean = false,
  onRequestClose: () => void = () => {},
  showSettingsWhenNoLogin: boolean = true,
): ConfigNavSection[] => {
  useTranslation();

  const coreSections = useCoreConfigNavSections(
    isAdmin,
    runningEE,
    loginEnabled,
    onRequestClose,
    showSettingsWhenNoLogin,
  );
  return extendPreferences(coreSections, {
    hideAdminBanner: true,
    accountSlot: <AiSettingsCard />,
  });
};

export type {
  ConfigNavSection,
  ConfigNavItem,
  ConfigColors,
} from "@editor/components/shared/config/configNavSections.core";
