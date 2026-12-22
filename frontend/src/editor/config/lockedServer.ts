
const lockEnabled =
  String(import.meta.env.VITE_DESKTOP_LOCK_SERVER ?? "")
    .trim()
    .toLowerCase() === "true";

const backendUrl = String(import.meta.env.VITE_DESKTOP_BACKEND_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

export const LOCKED_SERVER_URL: string =
  lockEnabled && backendUrl ? backendUrl : "";

export const isServerLockedByBuild = (): boolean => LOCKED_SERVER_URL !== "";
