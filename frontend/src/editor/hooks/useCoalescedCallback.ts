import { useEffect, useRef } from "react";

const DEFAULT_WINDOW_MS = 300;

export function useCoalescedCallback(
  callback: () => void | Promise<void>,
  trigger: unknown,
  windowMs: number = DEFAULT_WINDOW_MS,
): void {
  const lastRunAt = useRef(0);

  useEffect(() => {
    const run = async (): Promise<void> => {
      lastRunAt.current = Date.now();
      try {
        await callback();
      } catch (error) {
        console.error("[useCoalescedCallback] callback failed:", error);
      }
    };

    const wait = Math.max(0, lastRunAt.current + windowMs - Date.now());
    const timer = window.setTimeout(() => void run(), wait);
    return () => window.clearTimeout(timer);
  }, [callback, trigger, windowMs]);
}
