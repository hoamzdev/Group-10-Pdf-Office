import { useEffect, useState } from "react";

export interface SectionHeading {
  id: string;
  label: string;
}

export function useSectionHeadings(
  activeKey: string | undefined,
  container: HTMLElement | null,
): SectionHeading[] {
  const [headings, setHeadings] = useState<SectionHeading[]>([]);

  useEffect(() => {
    if (!container || !activeKey) {
      setHeadings([]);
      return;
    }
    const read = () => {

      const found = [
        ...container.querySelectorAll<HTMLElement>(
          ".settings-card__toggle[id], h2[id]",
        ),
      ].map((el) => ({
        id: el.id,
        label:
          el.querySelector(".settings-card__title")?.textContent?.trim() ??
          el.textContent?.trim() ??
          el.id,
      }));
      setHeadings((prev) =>
        prev.length === found.length &&
        prev.every((p, i) => p.id === found[i].id && p.label === found[i].label)
          ? prev
          : found,
      );
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [activeKey, container]);

  return headings;
}
