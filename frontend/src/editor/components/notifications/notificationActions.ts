import type { AppNotification } from "@editor/services/notifications";
import type { RetryPayload } from "@editor/services/notificationRetry";

export interface NotificationActionContext {
  notification: AppNotification;
  
  hasLocalFile: boolean;
  
  retryPayload: RetryPayload | null;
}

export interface ClientActionOutcome {
  ok: boolean;
  message?: string;
}

export interface ClientActionSpec {
  
  available(context: NotificationActionContext): boolean;
  
  run(
    context: NotificationActionContext,
    password?: string,
  ): ClientActionOutcome | void | Promise<ClientActionOutcome | void>;
  
  needsPassword?: boolean;
  
  closesPanel?: boolean | ((context: NotificationActionContext) => boolean);
}

export function closesPanelFor(
  spec: ClientActionSpec,
  context: NotificationActionContext,
): boolean {
  return typeof spec.closesPanel === "function"
    ? spec.closesPanel(context)
    : Boolean(spec.closesPanel);
}

export type ClientActionRegistry = Readonly<
  Record<string, ClientActionSpec | undefined>
>;

const NONE: ClientActionRegistry = {};

export function useNotificationActions(): ClientActionRegistry {
  return NONE;
}
