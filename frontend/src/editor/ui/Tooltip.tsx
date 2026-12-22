import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "@editor/ui/Tooltip.css";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

const GAP = 8;

export interface TooltipProps {
  
  content: ReactNode;
  placement?: TooltipPlacement;
  
  children: ReactElement;
  className?: string;
}

export function Tooltip({
  content,
  placement = "top",
  children,
  className,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const bubble = bubbleRef.current?.getBoundingClientRect();
    if (!anchor || !bubble) return;

    let top: number;
    let left: number;
    switch (placement) {
      case "bottom":
        top = anchor.bottom + GAP;
        left = anchor.left + anchor.width / 2 - bubble.width / 2;
        break;
      case "left":
        top = anchor.top + anchor.height / 2 - bubble.height / 2;
        left = anchor.left - bubble.width - GAP;
        break;
      case "right":
        top = anchor.top + anchor.height / 2 - bubble.height / 2;
        left = anchor.right + GAP;
        break;
      default:
        top = anchor.top - bubble.height - GAP;
        left = anchor.left + anchor.width / 2 - bubble.width / 2;
    }

    if (top < GAP && placement === "top") top = anchor.bottom + GAP;
    if (
      top + bubble.height > window.innerHeight - GAP &&
      placement === "bottom"
    )
      top = anchor.top - bubble.height - GAP;

    const maxLeft = window.innerWidth - bubble.width - GAP;
    setPos({
      top: Math.max(
        GAP,
        Math.min(top, window.innerHeight - bubble.height - GAP),
      ),
      left: Math.max(GAP, Math.min(left, Math.max(GAP, maxLeft))),
    });
  }, [placement]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
  }, [open, place, content]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const reflow = () => place();
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", reflow);
    
    window.addEventListener("scroll", reflow, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", reflow);
      window.removeEventListener("scroll", reflow, true);
    };
  }, [open, place]);

  return (
    
    <span
      ref={anchorRef}
      className={["sui-tip", className ?? ""].filter(Boolean).join(" ")}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, {
        "aria-describedby": open ? id : undefined,
      })}
      {open
        ? createPortal(
            <div
              ref={bubbleRef}
              role="tooltip"
              id={id}
              className="sui-tip__bubble"
              style={{
                top: pos?.top ?? 0,
                left: pos?.left ?? 0,
                visibility: pos ? "visible" : "hidden",
              }}
            >
              {content}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
