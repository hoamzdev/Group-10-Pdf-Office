import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import { isBackendNotReadyError } from "@editor/constants/backendErrors";
import { connectionModeService } from "@editor/services/connectionModeService";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";
import { isOffDeviceEndpointName } from "@editor/services/documentPrivacyService";
import { qk } from "@editor/query/keys";
import { CONFIG_STALE_TIME } from "@editor/query/staleTime";
import {
  isSelfHostedOffline,
  resolveEndpointEnabled,
  resolveEndpointsAvailability,
} from "@editor/api/endpointAvailability";
import type { EndpointAvailabilityDetails } from "@editor/types/endpointAvailability";

interface EndpointConfig {
  backendUrl: string;
}

const RETRY_DELAY_MS = 2500;
const OPTIMISTIC: EndpointAvailabilityDetails = { enabled: true, reason: null };

const subscribeReadiness = (onChange: () => void) => {
  const unsubBackend = tauriBackendService.subscribeToStatus(onChange);
  const unsubServer = selfHostedServerMonitor.subscribe(onChange);
  return () => {
    unsubBackend();
    unsubServer();
  };
};
const getBackendOnline = () => tauriBackendService.isOnline;
const getOffline = () => isSelfHostedOffline();

function useBackendReadiness(localOnly: boolean) {
  const backendOnline = useSyncExternalStore(
    subscribeReadiness,
    getBackendOnline,
  );
  const offline = useSyncExternalStore(subscribeReadiness, getOffline);

  return {
    ready: !localOnly || backendOnline || offline,
    backendOnline,
    offline,
  };
}

const retryWhileStarting = (_count: number, error: unknown) =>
  isBackendNotReadyError(error);

export function useEndpointEnabled(endpoint: string): {
  enabled: boolean | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
} {
  const queryClient = useQueryClient();
  const localOnly = useLocalProcessingOnly();
  const { ready, backendOnline, offline } = useBackendReadiness(localOnly);
  const queryKey = [...qk.endpointEnabled(endpoint), localOnly];

  const { data, refetch } = useQuery({
    queryKey,
    queryFn: () => resolveEndpointEnabled(endpoint),
    enabled: Boolean(endpoint) && ready,
    staleTime: CONFIG_STALE_TIME,
    retry: retryWhileStarting,
    retryDelay: RETRY_DELAY_MS,
  });

  const seenReadiness = useRef<string | null>(null);
  const readinessMark = `${backendOnline}:${offline}:${endpoint}`;
  useEffect(() => {
    const first = seenReadiness.current === null;
    seenReadiness.current = readinessMark;
    if (first || !ready) return;
    void queryClient.invalidateQueries({ queryKey });
  }, [readinessMark]);

  return {
    enabled: endpoint
      ? (data ?? (!localOnly || !isOffDeviceEndpointName(endpoint)))
      : null,
    loading: false,
    error: null,
    refetch: useCallback(async () => {
      await refetch();
    }, [refetch]),
  };
}

export function useMultipleEndpointsEnabled(endpoints: string[]): {
  endpointStatus: Record<string, boolean>;
  endpointDetails: Record<string, EndpointAvailabilityDetails>;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
} {
  const queryClient = useQueryClient();
  const localOnly = useLocalProcessingOnly();
  const { ready, backendOnline, offline } = useBackendReadiness(localOnly);
  const wanted = endpoints ?? [];
  const key = wanted.join(",");

  const queryKey = [...qk.endpointsAvailability(), key, localOnly];

  const { data, isPending, refetch } = useQuery({
    queryKey,
    queryFn: () => resolveEndpointsAvailability(key ? key.split(",") : []),
    enabled: wanted.length > 0 && ready,
    staleTime: CONFIG_STALE_TIME,
    retry: retryWhileStarting,
    retryDelay: RETRY_DELAY_MS,
  });

  const seenReadiness = useRef<string | null>(null);
  const readinessMark = `${backendOnline}:${offline}`;
  useEffect(() => {
    const first = seenReadiness.current === null;
    seenReadiness.current = readinessMark;
    if (first || !ready) return;
    void queryClient.invalidateQueries({
      queryKey: qk.endpointsAvailability(),
    });
  }, [readinessMark]);

  const projected = useMemo(() => {
    const status: Record<string, boolean> = {};
    const details: Record<string, EndpointAvailabilityDetails> = {};
    if (!data && !localOnly) return { status, details };
    for (const endpoint of key ? key.split(",") : []) {
      const detail =
        data?.[endpoint] ??
        (localOnly && isOffDeviceEndpointName(endpoint)
          ? { enabled: false, reason: "NOT_SUPPORTED_LOCALLY" as const }
          : OPTIMISTIC);
      status[endpoint] = detail.enabled;
      details[endpoint] = detail;
    }
    return { status, details };
  }, [data, key, localOnly]);

  return {
    endpointStatus: projected.status,
    endpointDetails: projected.details,
    loading: wanted.length > 0 && isPending,
    error: null,
    refetch: useCallback(async () => {
      await refetch();
    }, [refetch]),
  };
}

const DEFAULT_BACKEND_URL =
  import.meta.env.VITE_DESKTOP_BACKEND_URL || import.meta.env.VITE_API_BASE_URL;

export function useEndpointConfig(): EndpointConfig {
  const [backendUrl, setBackendUrl] = useState<string>(DEFAULT_BACKEND_URL);

  useEffect(() => {
    connectionModeService
      .getCurrentConfig()
      .then((config) => {
        if (
          !config.local_processing_only &&
          config.mode === "selfhosted" &&
          config.server_config?.url
        ) {
          setBackendUrl(config.server_config.url);
        } else {
          
          setBackendUrl(DEFAULT_BACKEND_URL);
        }
      })
      .catch((err) => {
        console.error("Failed to get connection config:", err);
        // Keep current URL on error
      });
  }, []);

  return { backendUrl };
}
