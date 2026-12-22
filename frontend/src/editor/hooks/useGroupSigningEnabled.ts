import { useAppConfig } from "@editor/contexts/AppConfigContext";

export function useGroupSigningEnabled(): boolean {
  return useGroupSigningState().enabled;
}

export function useGroupSigningState(): { enabled: boolean; settled: boolean } {
  const { loading: configLoading } = useAppConfig();
  return {
    enabled: false,
    settled: !configLoading,
  };
}
