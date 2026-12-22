import { isTauri } from "@tauri-apps/api/core";

export function getApiBaseUrl(): string {
  if (!isTauri()) {
    
    if (typeof window !== "undefined" && window.HVH_PDF_API_BASE_URL) {
      return window.HVH_PDF_API_BASE_URL;
    }

    return import.meta.env.VITE_API_BASE_URL;
  }

  return "";
}
