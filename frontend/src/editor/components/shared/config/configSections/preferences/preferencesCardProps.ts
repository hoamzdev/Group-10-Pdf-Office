import type {
  DesktopInstallActions,
  DesktopInstallCanInstall,
  DesktopInstallProgress,
  DesktopInstallState,
} from "@editor/components/shared/UpdateModal";

export interface DesktopUpdateModeControl {
  
  mode: "prompt" | "auto" | "disabled";
  
  locked: boolean;
  
  onChange: (mode: "prompt" | "auto" | "disabled") => Promise<void> | void;
}

export interface DesktopInstall {
  state: DesktopInstallState;
  progress: DesktopInstallProgress | null;
  errorMessage: string | null;
  tauriInstallReady: boolean;
  
  canInstall?: DesktopInstallCanInstall | null;
  actions: DesktopInstallActions;
}

export interface SoftwareUpdatesCardProps {
  desktopInstall?: DesktopInstall;
  desktopUpdateMode?: DesktopUpdateModeControl;
}
