import type { ReactNode } from "react";
import { StartupSetup as CoreStartupSetup } from "@editor/components/startup/StartupSetup.core";
import { useAppConfig } from "@editor/contexts/AppConfigContext";

export function StartupSetup({ children }: { children: ReactNode }) {
  const { config } = useAppConfig();
  if (!config?.appVersion) return <>{children}</>;
  return <CoreStartupSetup>{children}</CoreStartupSetup>;
}
