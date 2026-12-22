import type { SharingEnabledResult } from "@editor/hooks/useSharingEnabled.core";

export function useSharingEnabled(): SharingEnabledResult {
  return {
    sharingEnabled: false,
    shareLinksEnabled: false,
  };
}
