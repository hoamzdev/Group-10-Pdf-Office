import React from "react";
import PreferencesSection, {
  type PreferencesSectionProps,
} from "@editor/components/shared/config/configSections/preferences/PreferencesSection";

const GeneralSection: React.FC<PreferencesSectionProps> = (props) => {
  return <PreferencesSection {...props} hideUpdateSection />;
};

export default GeneralSection;
