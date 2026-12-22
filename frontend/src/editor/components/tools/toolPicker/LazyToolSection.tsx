import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Box } from "@mantine/core";

interface LazyToolSectionProps {
  
  estimatedHeight: number;
  children: ReactNode;
  
  scrollRoot?: RefObject<HTMLElement | null>;
  
  label?: string;
}

export function LazyToolSection({
  estimatedHeight,
  children,
  scrollRoot,
  label,
}: LazyToolSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const focusOnMountRef = useRef(false);

  useEffect(() => {
    if (mounted) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setMounted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { root: scrollRoot?.current ?? null, rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [mounted, scrollRoot]);

  useEffect(() => {
    if (!mounted || !focusOnMountRef.current) return;
    focusOnMountRef.current = false;
    ref.current?.querySelector<HTMLElement>("a, button, [tabindex]")?.focus();
  }, [mounted]);

  return (
    <Box
      ref={ref}
      w="100%"
      style={mounted ? undefined : { minHeight: estimatedHeight }}
    >
      {mounted ? (
        children
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={label}
          onClick={() => setMounted(true)}
          onFocus={() => {
            focusOnMountRef.current = true;
            setMounted(true);
          }}
        />
      )}
    </Box>
  );
}
