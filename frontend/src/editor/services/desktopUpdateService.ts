import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface UpdateInfo {
  
  version: string;
  
  currentVersion: string;
  
  releaseNotes: string | null;
}

export interface UpdateProgress {
  
  downloaded: number;
  
  total: number | null;
  
  percent: number;
}

export type UpdateMode = "prompt" | "auto" | "disabled";

export interface UpdateModeInfo {
  mode: UpdateMode;
  
  locked: boolean;
}

export interface CanInstallResult {
  
  canInstall: boolean;
  
  reason: string | null;
  
  installDir: string | null;
}

const KEY_PREFIX = "hvh-pdf-updater:";
const KEY_LAST_CHECKED = `${KEY_PREFIX}lastChecked`;
const KEY_CHECK_INTERVAL_HOURS = `${KEY_PREFIX}checkIntervalHours`;
const KEY_AUTO_DOWNLOAD = `${KEY_PREFIX}autoDownload`;
const KEY_SNOOZED_UNTIL = `${KEY_PREFIX}snoozedUntil`;

const DEFAULT_CHECK_INTERVAL_HOURS = 24;

class DesktopUpdateService {
  private periodicCheckTimer: ReturnType<typeof setInterval> | null = null;
  private progressUnlisten: UnlistenFn | null = null;
  private finishUnlisten: UnlistenFn | null = null;

  async checkForUpdate(): Promise<UpdateInfo | null> {
    try {
      return await invoke<UpdateInfo | null>("check_for_update");
    } catch (error) {
      console.error("[DesktopUpdateService] check_for_update failed:", error);
      return null;
    }
  }

  async downloadAndInstall(
    onProgress: (progress: UpdateProgress) => void,
    onFinish: () => void,
  ): Promise<void> {
    this.cleanupEventListeners();

    this.progressUnlisten = await listen<UpdateProgress>(
      "update-download-progress",
      (event) => onProgress(event.payload),
    );

    this.finishUnlisten = await listen<void>("update-download-finished", () =>
      onFinish(),
    );

    try {
      await invoke<void>("download_and_install_update");
    } finally {
      this.cleanupEventListeners();
    }
  }

  async restartApp(): Promise<void> {
    await invoke<void>("restart_app");
  }

  async getAppVersion(): Promise<string> {
    return invoke<string>("get_app_version");
  }

  async getUpdateModeInfo(): Promise<UpdateModeInfo> {
    try {
      return await invoke<UpdateModeInfo>("get_update_mode");
    } catch (error) {
      console.warn(
        "[DesktopUpdateService] get_update_mode failed, defaulting to prompt/unlocked:",
        error,
      );
      return { mode: "prompt", locked: false };
    }
  }

  async getUpdateMode(): Promise<UpdateMode> {
    return (await this.getUpdateModeInfo()).mode;
  }

  async setUpdateMode(mode: UpdateMode): Promise<void> {
    await invoke<void>("set_update_mode", { mode });
  }

  async canInstallUpdates(): Promise<CanInstallResult> {
    try {
      return await invoke<CanInstallResult>("can_install_updates");
    } catch (error) {
      console.warn(
        "[DesktopUpdateService] can_install_updates failed, assuming allowed:",
        error,
      );
      return { canInstall: true, reason: null, installDir: null };
    }
  }

  startPeriodicChecks(
    onUpdateAvailable: (update: UpdateInfo) => void,
    intervalHours?: number,
  ): void {
    this.stopPeriodicChecks();

    const hours = intervalHours ?? this.getCheckIntervalHours();
    const intervalMs = hours * 60 * 60 * 1000;

    this.periodicCheckTimer = setInterval(async () => {
      if (!this.shouldCheckNow()) return;
      const update = await this.checkForUpdate();
      this.setLastChecked();
      if (update) onUpdateAvailable(update);
    }, intervalMs);
  }

  stopPeriodicChecks(): void {
    if (this.periodicCheckTimer !== null) {
      clearInterval(this.periodicCheckTimer);
      this.periodicCheckTimer = null;
    }
  }

  shouldCheckNow(): boolean {
    const snoozedUntil = this.getSnoozedUntil();
    if (snoozedUntil !== null && Date.now() < snoozedUntil) return false;

    const lastChecked = this.getLastChecked();
    if (lastChecked === null) return true;

    const intervalMs = this.getCheckIntervalHours() * 60 * 60 * 1000;
    return Date.now() - lastChecked >= intervalMs;
  }

  getCheckIntervalHours(): number {
    const stored = localStorage.getItem(KEY_CHECK_INTERVAL_HOURS);
    return stored !== null
      ? parseInt(stored, 10)
      : DEFAULT_CHECK_INTERVAL_HOURS;
  }

  setCheckIntervalHours(hours: number): void {
    localStorage.setItem(KEY_CHECK_INTERVAL_HOURS, String(hours));
  }

  isAutoDownloadEnabled(): boolean {
    return localStorage.getItem(KEY_AUTO_DOWNLOAD) === "true";
  }

  setAutoDownload(value: boolean): void {
    localStorage.setItem(KEY_AUTO_DOWNLOAD, String(value));
  }

  getLastChecked(): number | null {
    const stored = localStorage.getItem(KEY_LAST_CHECKED);
    return stored !== null ? parseInt(stored, 10) : null;
  }

  setLastChecked(): void {
    localStorage.setItem(KEY_LAST_CHECKED, String(Date.now()));
  }

  getSnoozedUntil(): number | null {
    const stored = localStorage.getItem(KEY_SNOOZED_UNTIL);
    return stored !== null ? parseInt(stored, 10) : null;
  }

  snoozeFor(hours: number): void {
    localStorage.setItem(
      KEY_SNOOZED_UNTIL,
      String(Date.now() + hours * 60 * 60 * 1000),
    );
  }

  clearSnooze(): void {
    localStorage.removeItem(KEY_SNOOZED_UNTIL);
  }

  private cleanupEventListeners(): void {
    this.progressUnlisten?.();
    this.progressUnlisten = null;
    this.finishUnlisten?.();
    this.finishUnlisten = null;
  }
}

export const desktopUpdateService = new DesktopUpdateService();
