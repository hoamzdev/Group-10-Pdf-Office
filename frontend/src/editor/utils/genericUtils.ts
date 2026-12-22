

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function addEventListenerWithCleanup(
  target: EventTarget,
  event: string,
  handler: EventListener,
  options?: boolean | AddEventListenerOptions,
): () => void {
  target.addEventListener(event, handler, options);
  return () => target.removeEventListener(event, handler, options);
}

export function isClickOutside(
  event: MouseEvent,
  element: HTMLElement | null,
): boolean {
  return element ? !element.contains(event.target as Node) : true;
}
