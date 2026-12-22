import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { setupApiInterceptors as coreSetup } from "@editor/services/apiClientSetup.core";
import { operationRouter } from "@editor/services/operationRouter";

export async function getAuthHeaders(): Promise<Record<string, string>> {
  return {};
}
export function setupApiInterceptors(client: AxiosInstance): void {
  coreSetup(client);
  client.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
      const request = config as InternalAxiosRequestConfig & {
        endpointName?: string;
      };
      const base = await operationRouter.getBaseUrl(
        request.url,
        request.endpointName,
      );
      if (request.url && !request.url.startsWith("http"))
        request.url = `${base}${request.url}`;
      delete request.headers.Authorization;
      request.withCredentials = false;
      return request;
    },
  );
}
