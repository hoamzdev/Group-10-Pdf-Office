import { useMemo } from "react";
import { useAppConfig as useCoreAppConfig } from "@editor/contexts/AppConfigContext.core";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";
import { DESKTOP_DEFAULT_APP_CONFIG } from "@editor/config/defaultAppConfig";

export { AppConfigProvider } from "@editor/contexts/AppConfigContext.core";
export type {
  AppConfig,
  AppConfigProviderProps,
  AppConfigRetryOptions,
  AppConfigBootstrapMode,
} from "@editor/contexts/AppConfigContext.core";

export function useAppConfig() {
  const context = useCoreAppConfig();
  const localOnly = useLocalProcessingOnly();
  return useMemo(() => {

    const configFromServer =
      context.configFromServer && context.config !== DESKTOP_DEFAULT_APP_CONFIG;
    const withSource =
      configFromServer === context.configFromServer
        ? context
        : { ...context, configFromServer };
    if (!localOnly || !withSource.config) return withSource;
    return {
      ...withSource,
      config: {
        ...withSource.config,
        storageEnabled: false,
        storageSharingEnabled: false,
        storageShareLinksEnabled: false,
        storageShareEmailEnabled: false,
        storageGroupSigningEnabled: false,
        aiEngineEnabled: false,
        enableMobileScanner: false,
        enableMobileSignature: false,
      },
    };
  }, [context, localOnly]);
}
