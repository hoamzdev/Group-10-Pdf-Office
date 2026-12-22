import type { AxiosInstance } from "axios";
import { getBrowserId } from "@editor/utils/browserIdentifier";

export function setupApiInterceptors(client: AxiosInstance): void {
  
  client.interceptors.request.use(
    (config) => {
      const browserId = getBrowserId();
      config.headers["X-Browser-Id"] = browserId;
      return config;
    },
    (error) => Promise.reject(error),
  );
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  return {};
}
