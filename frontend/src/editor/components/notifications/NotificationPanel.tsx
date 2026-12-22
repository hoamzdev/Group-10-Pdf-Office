import { Fragment, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import DividerWithText from "@editor/components/shared/DividerWithText";
import { useNotifications } from "@editor/hooks/useNotifications";
import type { ClientActionRegistry } from "@editor/components/notifications/notificationActions";
import {
  NotificationItem,
  type PasswordPrompt,
} from "@editor/components/notifications/NotificationItem";
import "@editor/components/notifications/NotificationBell.css";

export const NOTIFICATIONS_PANEL_ID = "quick-nav-notifications-panel";

export interface NotificationPanelProps {
  onClose: () => void;
  id?: string;
  
  registry: ClientActionRegistry;
  style?: React.CSSProperties;
  className?: string;
  
  onRequestPassword: (prompt: PasswordPrompt) => void;
}

export function NotificationPanel({
  onClose,
  registry,
  id,
  style,
  className,
  onRequestPassword,
}: NotificationPanelProps) {
  const { t } = useTranslation();
  const { notifications, unreadCount, documentStateFor, markAllSeen } =
    useNotifications();
  const panel = useRef<HTMLDivElement>(null);
  const headingId = useId();
  
  const [firstSeenId, setFirstSeenId] = useState<string | null>(null);

  const marked = useRef(false);
  useEffect(() => {
    if (marked.current) return;
    marked.current = true;
    
    setFirstSeenId(notifications[unreadCount]?.id ?? null);
    markAllSeen();
  }, [notifications, unreadCount, markAllSeen]);

  const boundaryIndex = firstSeenId
    ? notifications.findIndex((notification) => notification.id === firstSeenId)
    : notifications.length;
  const dividedAt = Math.max(0, boundaryIndex);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => {
      if (panel.current?.contains(document.activeElement)) opener?.focus();
    };
  }, []);

  useEffect(() => {
    const closeOnOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (panel.current?.contains(target)) return;
      
      if (target.closest?.("[data-notifications-trigger]")) return;
      
      if (target.closest?.(".notification-bell__menu")) return;
      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  return (
    <div
      ref={panel}
      className={
        className
          ? `notification-bell__panel ${className}`
          : "notification-bell__panel"
      }
      id={id}
      role="dialog"
      tabIndex={-1}
      aria-labelledby={headingId}
      style={style}
    >
      <h2 className="notification-bell__heading" id={headingId}>
        {t("notifications.title", "Notifications")}
      </h2>

      {notifications.length === 0 ? (
        <p className="notification-bell__empty">
          {t("notifications.empty", "You're all caught up.")}
        </p>
      ) : (
        <ul className="notification-bell__list">
          {notifications.map((notification, index) => (
            <Fragment key={notification.id}>
              {index === 0 && dividedAt > 0 && (
                <li aria-hidden>
                  <DividerWithText
                    className="notification-bell__divider notification-bell__divider--new"
                    text={t("notifications.section.new", "New")}
                  />
                </li>
              )}
              {/* Only with unread rows above it. */}
              {index === dividedAt && dividedAt > 0 && (
                <li aria-hidden>
                  <DividerWithText
                    className="notification-bell__divider"
                    text={t("notifications.section.earlier", "Earlier")}
                  />
                </li>
              )}
              <NotificationItem
                notification={notification}
                unread={index < dividedAt}
                documentState={documentStateFor(notification)}
                registry={registry}
                onDismissPanel={onClose}
                onRequestPassword={onRequestPassword}
              />
            </Fragment>
          ))}
        </ul>
      )}
    </div>
  );
}
