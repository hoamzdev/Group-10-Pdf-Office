import {
  PlatformProviders as CorePlatformProviders,
  PlatformProvidersProps,
} from "@editor/components/PlatformProviders.core";

export type { PlatformProvidersProps };

export function PlatformProviders({
  children,
  appConfigRetryOptions,
  appConfigProviderProps,
}: PlatformProvidersProps) {
  return (
    <CorePlatformProviders
      appConfigRetryOptions={appConfigRetryOptions}
      appConfigProviderProps={appConfigProviderProps}
    >
      {children}
    </CorePlatformProviders>
  );
}
