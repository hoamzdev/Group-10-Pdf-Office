import { useSyncExternalStore } from "react";

export type SigningIntent =
  | "create"
  | "list"
  | { kind: "request" | "session"; sessionId: string };
let pending: SigningIntent | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => pending;

export function requestSigningIntent(intent: SigningIntent | null): void {
  pending = intent;
  listeners.forEach((listener) => listener());
}

export function usePendingSigningIntent(): SigningIntent | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
