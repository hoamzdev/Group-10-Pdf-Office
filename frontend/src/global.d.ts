/// <reference types="vite-plugin-svgr/client" />

declare module "*.js";
declare module "*.module.css";

declare global {
  interface Window {
    __HVH_PDF_BASE_URL__?: string;
    HVH_PDF_API_BASE_URL?: string;
    endpointAvailabilityService?: unknown;
    pdfjsLib?: typeof import("pdfjs-dist");
    
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: "read" | "readwrite";
      startIn?: FileSystemHandle | string;
    }) => Promise<FileSystemDirectoryHandle>;
  }

  interface FileSystemHandle {
    queryPermission?: (descriptor?: {
      mode?: "read" | "readwrite";
    }) => Promise<PermissionState>;
    requestPermission?: (descriptor?: {
      mode?: "read" | "readwrite";
    }) => Promise<PermissionState>;
  }
}

declare module "axios" {
  export interface AxiosRequestConfig<_D = unknown> {
    suppressErrorToast?: boolean;
    
      skipAuthRedirect?: boolean;
    skipBackendReadyCheck?: boolean;
    
    endpointName?: string;
  }

  export interface InternalAxiosRequestConfig<_D = unknown> {
    suppressErrorToast?: boolean;
    skipAuthRedirect?: boolean;
    skipBackendReadyCheck?: boolean;
    endpointName?: string;
  }
}

export {};
