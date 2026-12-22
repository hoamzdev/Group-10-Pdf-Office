import { useEffect, useState, type RefObject } from "react";

const DEFAULT_ROOT_MARGIN = "400px";

function nearestScrollableAncestor(element: Element): Element | null {
  let parent = element.parentElement;
  while (parent) {
    const { overflowY } = window.getComputedStyle(parent);
    if (
      overflowY === "auto" ||
      overflowY === "scroll" ||
      overflowY === "overlay"
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

export function useInViewport(
  ref: RefObject<Element | null>,
  rootMargin: string = DEFAULT_ROOT_MARGIN,
): boolean {
  const [inViewport, setInViewport] = useState(false);

  useEffect(() => {
    if (inViewport) return;
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewport(true);
          observer.disconnect();
        }
      },
      { root: nearestScrollableAncestor(element), rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, rootMargin, inViewport]);

  return inViewport;
}
