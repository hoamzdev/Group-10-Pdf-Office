import apiClient from "@editor/services/apiClient";

const NOTIFICATIONS_PATH = "/api/v1/notifications";

export type NotificationSource = "FAILURE";

export type NotificationSeverity = "ERROR" | "WARNING" | "INFO";

export type NotificationOrigin = "TOOL" | "POLICY" | "PIPELINE";

export type NotificationOwnership = "MINE" | "THEIRS" | "UNOWNED";

export type NotificationActionSlot = "RESOLUTION" | "SECONDARY" | "OVERFLOW";

export type DocumentLocation = "BROWSER" | "SMART_FOLDER" | "UNREACHABLE";

export interface NotificationActionOffer {
  id: string;
  labelKey: string;
  
  defaultLabel: string;
  slot: NotificationActionSlot;
  
  enabled: boolean;
  disabledReasonKey: string | null;
}

export interface AppNotification {
  
  id: string;
  source: NotificationSource;
  
  kindId: string;
  origin: NotificationOrigin;
  ownership: NotificationOwnership;
  severity: NotificationSeverity;
  status: string;
  titleKey: string;
  defaultTitle: string;
  detail: string | null;
  
  fileId: string | null;
  
  documentName: string | null;
  documentLocation: DocumentLocation;
  
  heldByServer: boolean;
  
  sourceId: string | null;
  policyId: string | null;
  occurrences: number;
  createdAt: string;
  lastSeenAt: string;
  actions: NotificationActionOffer[];
}

interface NotificationsResponse {
  notifications: AppNotification[];
  viewerReviewsTeam: boolean;
  viewerKey: string;
}

export interface FetchedNotifications {
  notifications: AppNotification[];
  
  viewerReviewsTeam: boolean;
  
  viewerKey: string | null;
}

export async function fetchNotifications(
  limit = 20,
): Promise<FetchedNotifications> {
  try {
    const response = await apiClient.get<NotificationsResponse>(
      `${NOTIFICATIONS_PATH}?limit=${limit}`,
      { suppressErrorToast: true },
    );
    return {
      notifications: response?.data?.notifications ?? [],
      viewerReviewsTeam: response?.data?.viewerReviewsTeam ?? true,
      viewerKey: response?.data?.viewerKey || null,
    };
  } catch {
    return { notifications: [], viewerReviewsTeam: true, viewerKey: null };
  }
}

export async function reportNotificationResolved(
  notificationId: string,
): Promise<boolean> {
  try {
    await apiClient.post(
      `${NOTIFICATIONS_PATH}/${encodeURIComponent(notificationId)}/resolved`,
      undefined,
      { suppressErrorToast: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function dispatchNotificationAction(
  notificationId: string,
  actionId: string,
): Promise<string | null> {
  try {
    await apiClient.post(
      `${NOTIFICATIONS_PATH}/${encodeURIComponent(notificationId)}/actions/${encodeURIComponent(actionId)}`,
      undefined,
      { suppressErrorToast: true },
    );
    return null;
  } catch (error) {
    const response = (
      error as {
        response?: {
          status?: number;
          data?: { detail?: string; title?: string };
        };
      }
    )?.response;
    
    console.warn(
      `Notification action ${actionId} on ${notificationId} failed`,
      response?.status ?? "no response",
    );
    return response?.data?.detail ?? response?.data?.title ?? "";
  }
}
