import { ReactNode } from "react";
import { PlatformProviders as ProprietaryPlatformProviders } from "@editor/components/PlatformProviders.proprietary";
import { DESKTOP_DEFAULT_APP_CONFIG } from "@editor/config/defaultAppConfig";

export function PlatformProviders({ children }: { children: ReactNode }) {
  return (
    <ProprietaryPlatformProviders
      appConfigRetryOptions={{
        maxRetries: 5,
        initialDelay: 1000,
      }}
      appConfigProviderProps={{
        initialConfig: DESKTOP_DEFAULT_APP_CONFIG,
        bootstrapMode: "non-blocking",
        autoFetch: false,
      }}
    >
      {children}
    </ProprietaryPlatformProviders>
  );
}
