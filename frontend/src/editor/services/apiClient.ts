

import type { AxiosInstance } from "axios";
import { create } from "@editor/services/tauriHttpClient";
import { handleHttpError } from "@editor/services/httpErrorHandler";
import { setupApiInterceptors } from "@editor/services/apiClientSetup";
import { getApiBaseUrl } from "@editor/services/apiClientConfig";

const apiClient = create({
  baseURL: getApiBaseUrl(),
  responseType: "json",
  withCredentials: false, // Desktop doesn't need credentials
});

setupApiInterceptors(apiClient as unknown as AxiosInstance);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    await handleHttpError(error); 
    return Promise.reject(error);
  },
);

export default apiClient;
