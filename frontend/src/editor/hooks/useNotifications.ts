import { useSyncExternalStore } from "react";
import {
  fetchNotifications,
  type AppNotification,
} from "@editor/services/notifications";
import {
  hasLocalFile,
  loadRetryPayload,
  type RetryPayload,
} from "@editor/services/notificationRetry";

const POLL_INTERVAL_MS = 30_000;
const SEEN_STORAGE_KEY_PREFIX = "hvh.notifications.readThroughAt";

function seenStorageKey(viewerKey: string | null): string | null {
  return viewerKey ? `${SEEN_STORAGE_KEY_PREFIX}.${viewerKey}` : null;
}

function orderedAt(notification: AppNotification): number {
  return Date.parse(notification.lastSeenAt);
}

function readReadThrough(viewerKey: string | null): number | null {
  const key = seenStorageKey(viewerKey);
  if (!key) return null;
  try {
    const stored = Number(window.localStorage.getItem(key));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  } catch {
    
    return null;
  }
}

function writeReadThrough(viewerKey: string | null, at: number): void {
  const key = seenStorageKey(viewerKey);
  if (!key) return;
  try {
    window.localStorage.setItem(key, String(at));
  } catch {
    // The marker just will not survive a reload.
  }
}

export function clearNotificationReadState(): void {
  const key = seenStorageKey(snapshot.viewerKey);
  if (key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Nothing to clear that a read could trust anyway.
    }
  }
  publish({ ...snapshot, readThroughAt: null, viewerKey: null });
}

export interface NotificationDocumentState {
  hasLocalFile: boolean;
  retryPayload: RetryPayload | null;
}

const NO_DOCUMENT: NotificationDocumentState = {
  hasLocalFile: false,
  retryPayload: null,
};

export function isResolvableHere(notification: AppNotification): boolean {
  return notification.documentLocation === "BROWSER";
}

function isHeldByServer(notification: AppNotification): boolean {
  return notification.heldByServer;
}

interface NotificationsSnapshot {
  notifications: AppNotification[];
  
  documents: Record<string, NotificationDocumentState>;
  
  readThroughAt: number | null;
  
  viewerKey: string | null;
}

const NOTHING_LOADED: NotificationsSnapshot = {
  notifications: [],
  documents: {},
  readThroughAt: null,
  viewerKey: null,
};

let snapshot: NotificationsSnapshot = NOTHING_LOADED;
const subscribers = new Set<() => void>();
let pollTimer: number | null = null;
let inFlight: Promise<void> | null = null;

let cycle = 0;
let notifyQueued = false;

function getSnapshot(): NotificationsSnapshot {
  return snapshot;
}

function publish(next: NotificationsSnapshot): void {
  snapshot = next;
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => {
    notifyQueued = false;
    subscribers.forEach((notify) => notify());
  });
}

async function read(forCycle: number): Promise<void> {
  const {
    notifications: listed,
    viewerReviewsTeam,
    viewerKey,
  } = await fetchNotifications();
  if (forCycle !== cycle) return;

  const fileIds = [
    ...new Set(
      listed
        .filter(isResolvableHere)
        .map((notification) => notification.fileId)
        .filter((fileId): fileId is string => fileId !== null),
    ),
  ];
  const resolved = await Promise.all(
    fileIds.map(
      async (fileId) =>
        [
          fileId,
          {
            hasLocalFile: await hasLocalFile(fileId),
            retryPayload: await loadRetryPayload(fileId),
          },
        ] as const,
    ),
  );
  if (forCycle !== cycle) return;

  const documents = Object.fromEntries(resolved);

  const visible = viewerReviewsTeam
    ? listed
    : listed.filter(
        
        (n) =>
          isHeldByServer(n) ||
          (isResolvableHere(n) &&
            Boolean(n.fileId && documents[n.fileId]?.hasLocalFile)),
      );

  publish({
    ...snapshot,
    notifications: visible,
    documents,
    viewerKey,
    readThroughAt: readReadThrough(viewerKey),
  });
}

function load(): Promise<void> {
  if (inFlight) return inFlight;
  const pending = read(cycle).finally(() => {
    if (inFlight === pending) inFlight = null;
  });
  inFlight = pending;
  return pending;
}

let freshReadQueued = false;

function loadFresh(): void {
  const inFlightRead = inFlight;
  if (!inFlightRead) {
    void load();
    return;
  }
  if (freshReadQueued) return;
  freshReadQueued = true;
  void inFlightRead.finally(() => {
    freshReadQueued = false;
    
    if (subscribers.size === 0) return;
    void load();
  });
}

function pollIfWatching(): void {
  if (document.visibilityState === "visible") void load();
}

function startPolling(): void {
  cycle += 1;
  
  snapshot = NOTHING_LOADED;
  pollTimer = window.setInterval(pollIfWatching, POLL_INTERVAL_MS);
  document.addEventListener("visibilitychange", onVisibilityChange);
  void load();
}

function onVisibilityChange(): void {
  if (document.visibilityState === "visible") void load();
}

function stopPolling(): void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
  document.removeEventListener("visibilitychange", onVisibilityChange);
  
  cycle += 1;
  inFlight = null;
  snapshot = NOTHING_LOADED;
}

function subscribe(onStoreChange: () => void): () => void {
  subscribers.add(onStoreChange);
  if (subscribers.size === 1) startPolling();
  return () => {
    subscribers.delete(onStoreChange);
    if (subscribers.size === 0) stopPolling();
  };
}

function markAllSeen(): void {
  
  const newest = Math.max(
    ...snapshot.notifications.map(orderedAt).filter(Number.isFinite),
  );
  if (!Number.isFinite(newest)) return;
  if (snapshot.readThroughAt !== null && newest <= snapshot.readThroughAt)
    return;
  writeReadThrough(snapshot.viewerKey, newest);
  publish({ ...snapshot, readThroughAt: newest });
}

function refresh(): void {
  
  loadFresh();
}

export function refreshNotificationsNow(): void {
  if (subscribers.size === 0) return;
  loadFresh();
}

export interface NotificationsState {
  notifications: AppNotification[];
  
  unreadCount: number;
  documentStateFor: (
    notification: AppNotification,
  ) => NotificationDocumentState;
  markAllSeen: () => void;
  refresh: () => void;
}

export function useNotifications(): NotificationsState {
  const { notifications, documents, readThroughAt } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

  const unreadCount =
    readThroughAt === null
      ? notifications.length
      : notifications.filter((n) => !(orderedAt(n) <= readThroughAt)).length;

  return {
    notifications,
    unreadCount,
    documentStateFor: (notification) =>
      (notification.fileId ? documents[notification.fileId] : null) ??
      NO_DOCUMENT,
    markAllSeen,
    refresh,
  };
}
