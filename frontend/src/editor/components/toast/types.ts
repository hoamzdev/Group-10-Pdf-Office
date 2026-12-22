import { ReactNode } from "react";

export type ToastLocation =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "bottom-center";
export type ToastAlertType = "success" | "error" | "warning" | "neutral";

export interface ToastOptions {
  alertType?: ToastAlertType;
  title: string;
  
  privateTitle?: boolean;
  body?: ReactNode;
  
  privateBody?: boolean;
  buttonText?: string;
  buttonCallback?: () => void;
  isPersistentPopup?: boolean;
  location?: ToastLocation;
  icon?: ReactNode;
  
  progressBarPercentage?: number;
  
  durationMs?: number;
  
  id?: string;
  
  expandable?: boolean;
  
  glowColor?: string;
}

export interface ToastInstance extends Omit<
  ToastOptions,
  "id" | "progressBarPercentage"
> {
  id: string;
  alertType: ToastAlertType;
  isPersistentPopup: boolean;
  location: ToastLocation;
  durationMs: number;
  expandable: boolean;
  isExpanded: boolean;
  
  count?: number;
  
  progress?: number;
  
  justCompleted: boolean;
  createdAt: number;
}

export interface ToastApi {
  show: (options: ToastOptions) => string;
  update: (id: string, options: Partial<ToastOptions>) => void;
  updateProgress: (id: string, progress: number) => void;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}
