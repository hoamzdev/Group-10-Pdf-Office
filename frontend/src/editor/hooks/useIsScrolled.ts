import { useCallback, useState } from "react";

export function useIsScrolled() {
  const [scrolled, setScrolled] = useState(false);
  const scrollRef = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const update = () => setScrolled(el.scrollTop > 0);
    update();
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      el.removeEventListener("scroll", update);
      setScrolled(false);
    };
  }, []);
  return { scrolled, scrollRef };
}
