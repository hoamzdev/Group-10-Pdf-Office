import { RefObject, useEffect } from "react";

interface UseWheelZoomOptions {
  
  ref: RefObject<Element | null>;
  
  onZoomIn: () => void;
  
  onZoomOut: () => void;
  
  enabled?: boolean;
  
  threshold?: number;
  
  requireModifierKey?: boolean;
}

export function useWheelZoom({
  ref,
  onZoomIn,
  onZoomOut,
  enabled = true,
  threshold = 10,
  requireModifierKey = true,
}: UseWheelZoomOptions) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const element = ref.current;
    if (!element) {
      return;
    }

    let accumulator = 0;

    const handleWheel = (event: Event) => {
      const wheelEvent = event as WheelEvent;
      const hasModifier = wheelEvent.ctrlKey || wheelEvent.metaKey;
      if (requireModifierKey && !hasModifier) {
        return;
      }

      wheelEvent.preventDefault();
      wheelEvent.stopPropagation();

      accumulator += wheelEvent.deltaY;

      if (accumulator <= -threshold) {
        onZoomIn();
        accumulator = 0;
      } else if (accumulator >= threshold) {
        onZoomOut();
        accumulator = 0;
      }
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", handleWheel);
    };
  }, [ref, onZoomIn, onZoomOut, enabled, threshold, requireModifierKey]);
}
