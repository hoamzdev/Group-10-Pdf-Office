/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  /** "true" shows the PDF text editor's accessibility editing. */
  readonly VITE_ACCESSIBILITY_EDITING: string;
  readonly VITE_GOOGLE_DRIVE_CLIENT_ID: string;
  readonly VITE_GOOGLE_DRIVE_API_KEY: string;
  readonly VITE_GOOGLE_DRIVE_APP_ID: string;
  readonly VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_ID: string;
  readonly VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_SECRET?: string;
  readonly VITE_DESKTOP_BACKEND_URL: string;
  readonly VITE_DESKTOP_LOCK_SERVER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * Dev-only worktree folder basename injected by vite.config at dev-serve time
 * (empty string in production builds).
 */
declare const __DEV_WORKTREE_LABEL__: string;
