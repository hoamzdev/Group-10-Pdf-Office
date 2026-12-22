

import { useSyncExternalStore } from "react";

export interface BulkAddProgress {
  
  done: number;
  
  total: number;
}

const IDLE: BulkAddProgress = { done: 0, total: 0 };

let progress: BulkAddProgress = IDLE;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function reportBulkAddProgress(done: number, total: number): void {
  progress = { done, total };
  emit();
}

export function clearBulkAddProgress(): void {
  if (progress === IDLE) return;
  progress = IDLE;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBulkAddProgress(): BulkAddProgress {
  return useSyncExternalStore(
    subscribe,
    () => progress,
    () => IDLE,
  );
}
