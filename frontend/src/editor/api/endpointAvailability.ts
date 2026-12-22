import {
  fetchEndpointEnabled as fetchCoreEndpointEnabled,
  fetchEndpointsAvailability as fetchCoreEndpointsAvailability,
} from "@editor/api/config";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import type { EndpointAvailabilityDetails } from "@editor/types/endpointAvailability";

export type EndpointAvailabilityMap = Record<
  string,
  EndpointAvailabilityDetails
>;

export function isSelfHostedOffline(): boolean {
  return (
    selfHostedServerMonitor.getSnapshot().status === "offline" &&
    !!tauriBackendService.getBackendUrl()
  );
}

export async function resolveEndpointsAvailability(
  _endpoints: string[],
): Promise<EndpointAvailabilityMap> {
  return fetchCoreEndpointsAvailability();
}

export async function resolveEndpointEnabled(
  endpoint: string,
): Promise<boolean> {
  return fetchCoreEndpointEnabled(endpoint);
}
