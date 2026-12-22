import { useEffect, useRef } from "react";

export function useInputAria(options: {
  describedBy?: string;
  required?: boolean;
}) {
  const { describedBy, required } = options;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    applyAria(ref.current, "aria-describedby", describedBy);
    applyAria(ref.current, "aria-required", required ? "true" : undefined);
  });
  return ref;
}

export function useThumbAria(
  describedBy: string | undefined,
  invalid: boolean | undefined,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const thumb = rootRef.current?.querySelector('[role="slider"]');
    applyAria(thumb, "aria-describedby", describedBy);
    applyAria(thumb, "aria-invalid", invalid ? "true" : undefined);
  });
  return rootRef;
}

function applyAria(
  el: Element | null | undefined,
  attribute: string,
  value: string | undefined,
) {
  if (!el) return;
  if (value !== undefined) {
    el.setAttribute(attribute, value);
  } else {
    el.removeAttribute(attribute);
  }
}
