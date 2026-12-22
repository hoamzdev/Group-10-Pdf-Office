import { useAppConfig } from "@editor/contexts/AppConfigContext";

export interface SharingEnabledResult {
  sharingEnabled: boolean;
  shareLinksEnabled: boolean;
}

export function useSharingEnabled(): SharingEnabledResult {
  const { config } = useAppConfig();
  return {
    sharingEnabled: config?.storageSharingEnabled === true,
    shareLinksEnabled: config?.storageShareLinksEnabled === true,
  };
}
