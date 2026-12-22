import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { StartupSetup } from "@editor/components/startup/StartupSetup";

export function StartupPrompts() {
  const { config } = useAppConfig();

  if (!config) {
    return null;
  }

  return <StartupSetup>{null}</StartupSetup>;
}
