import React, {
  createContext,
  useContext,
  useMemo,
  useEffect,
  useLayoutEffect,
  useCallback,
  useState,
  ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_APP_CONFIG, fetchAppConfig } from "@editor/api/config";
import { qk } from "@editor/query/keys";
import i18n from "i18next";
import { CONFIG_STALE_TIME } from "@editor/query/staleTime";
import type {
  AppConfig,
  AppConfigBootstrapMode,
} from "@editor/types/appConfig";
import {
  setPdfAccessPolicy,
  setSignedPdfEditPolicy,
} from "@editor/services/pdfAccessService";

export interface AppConfigRetryOptions {
  maxRetries?: number;
  initialDelay?: number;
}

export type { AppConfig, AppConfigBootstrapMode };

interface AppConfigContextValue {
  config: AppConfig | null;
  
  configFromServer: boolean;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const AppConfigContext = createContext<AppConfigContextValue | undefined>({
  config: null,
  configFromServer: false,
  loading: true,
  error: null,
  refetch: async () => {},
});

export interface AppConfigProviderProps {
  children: ReactNode;
  retryOptions?: AppConfigRetryOptions;
  initialConfig?: AppConfig | null;
  bootstrapMode?: AppConfigBootstrapMode;
  autoFetch?: boolean;
  onConfigLoaded?: (config: AppConfig) => void;
}

function statusOf(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

function errorMessage(error: unknown): string {
  const axiosLike = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return (
    axiosLike?.response?.data?.message ||
    axiosLike?.message ||
    i18n.t("error.unknown", "Unknown error occurred")
  );
}

export const AppConfigProvider: React.FC<AppConfigProviderProps> = ({
  children,
  retryOptions,
  initialConfig = null,
  bootstrapMode = "blocking",
  autoFetch = true,
  onConfigLoaded,
}) => {
  const maxRetries = retryOptions?.maxRetries ?? 0;
  const initialDelay = retryOptions?.initialDelay ?? 1000;
  
  const seeded = Boolean(initialConfig) && bootstrapMode !== "blocking";

  const onConfigLoadedRef = React.useRef(onConfigLoaded);
  onConfigLoadedRef.current = onConfigLoaded;

  const queryClient = useQueryClient();
  
  const [signedIn, setSignedIn] = useState(false);

  const refetch = useCallback(async () => {
    setSignedIn(true);
    await queryClient.fetchQuery({
      queryKey: qk.appConfig(),
      queryFn: fetchAppConfig,
      staleTime: 0,
    });
  }, [queryClient]);

  const fetching = autoFetch || signedIn;

  const { data, error, isFetching } = useQuery({
    queryKey: qk.appConfig(),
    queryFn: fetchAppConfig,
    enabled: fetching,
    staleTime: CONFIG_STALE_TIME,
    
    retry: (failureCount, err) => {
      const status = statusOf(err);
      return (!status || status >= 500) && failureCount < maxRetries;
    },
    retryDelay: (attempt) => initialDelay * 2 ** attempt,
  });

  useEffect(() => {
    if (error) console.error("[AppConfig] Failed to fetch app config:", error);
  }, [error]);

  useEffect(() => {
    if (data) onConfigLoadedRef.current?.(data);
  }, [data]);

  const value = useMemo<AppConfigContextValue>(() => {

    const configFromServer =
      (data != null && data !== DEFAULT_APP_CONFIG) ||
      (data == null && !autoFetch && initialConfig != null);
    return {
      config:
        data ??
        initialConfig ??
        (error ? DEFAULT_APP_CONFIG : null),
      configFromServer,

      loading: seeded
        ? false
        : !autoFetch
          ? true
          : fetching
            ? isFetching
            : false,
      error: error ? errorMessage(error) : null,
      refetch,
    };
  }, [
    data,
    error,
    isFetching,
    initialConfig,
    seeded,
    autoFetch,
    fetching,
    refetch,
  ]);

  useLayoutEffect(() => {
    setPdfAccessPolicy(value.config?.honorOwnerPasswords !== false);
  }, [value.config?.honorOwnerPasswords]);

  useLayoutEffect(() => {
    setSignedPdfEditPolicy(value.config?.blockSignedPdfEdits === true);
  }, [value.config?.blockSignedPdfEdits]);

  useLayoutEffect(() => () => setPdfAccessPolicy(true), []);

  return (
    <AppConfigContext.Provider value={value}>
      {children}
    </AppConfigContext.Provider>
  );
};

export function useAppConfig(): AppConfigContextValue {
  const context = useContext(AppConfigContext);
  if (context === undefined) {
    throw new Error("useAppConfig must be used within AppConfigProvider");
  }
  return context;
}
