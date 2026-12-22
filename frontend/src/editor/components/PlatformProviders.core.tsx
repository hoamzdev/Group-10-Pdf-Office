import { ReactNode, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createAppQueryClient } from "@editor/query/queryClient";
import { ToolRegistryProvider } from "@editor/contexts/ToolRegistryProvider";
import { PreferencesProvider } from "@editor/contexts/PreferencesContext";
import { ThemeProvider } from "@editor/components/shared/ThemeProvider";
import {
  AppConfigProvider,
  AppConfigProviderProps,
  AppConfigRetryOptions,
} from "@editor/contexts/AppConfigContext";

type AppConfigProviderOverrides = Omit<
  AppConfigProviderProps,
  "children" | "retryOptions"
>;

export interface PlatformProvidersProps {
  children: ReactNode;
  appConfigRetryOptions?: AppConfigRetryOptions;
  appConfigProviderProps?: Partial<AppConfigProviderOverrides>;
}

export function PlatformProviders({
  children,
  appConfigRetryOptions,
  appConfigProviderProps,
}: PlatformProvidersProps) {
  const [queryClient] = useState(createAppQueryClient);
  return (
    <PreferencesProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AppConfigProvider
            retryOptions={appConfigRetryOptions}
            {...appConfigProviderProps}
          >
            <ToolRegistryProvider>{children}</ToolRegistryProvider>
          </AppConfigProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </PreferencesProvider>
  );
}
