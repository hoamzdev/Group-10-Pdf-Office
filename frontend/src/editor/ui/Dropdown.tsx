import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "@editor/ui/Dropdown.css";

type Alignment = "start" | "end";

interface DropdownContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  
  menuRef: React.RefObject<HTMLDivElement | null>;
  menuId: string;
  align: Alignment;
}

const DropdownContext = createContext<DropdownContextValue | null>(null);

function useDropdownCtx(): DropdownContextValue {
  const ctx = useContext(DropdownContext);
  if (!ctx)
    throw new Error(
      "Dropdown subcomponents must be used inside <Dropdown.Root>",
    );
  return ctx;
}

export interface DropdownRootProps {
  
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  
  align?: Alignment;
  children: ReactNode;
  className?: string;
}

function Root({
  open: openProp,
  defaultOpen,
  onOpenChange,
  align = "end",
  children,
  className,
}: DropdownRootProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen ?? false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolled;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolled(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const triggerRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        !(menuRef.current && menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const value = useMemo<DropdownContextValue>(
    () => ({ open, setOpen, triggerRef, menuRef, menuId, align }),
    [open, setOpen, menuId, align],
  );

  return (
    <DropdownContext.Provider value={value}>
      <div
        ref={containerRef}
        className={["sui-dd", className ?? ""].filter(Boolean).join(" ")}
      >
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export interface DropdownTriggerProps {
  popupRole?: "menu" | "dialog";
  
  children: ReactElement<{
    onClick?: (e: React.MouseEvent) => void;
    "aria-haspopup"?: string;
    "aria-expanded"?: boolean;
    "aria-controls"?: string;
    ref?: React.Ref<unknown>;
  }>;
}

function Trigger({ children, popupRole = "menu" }: DropdownTriggerProps) {
  const { open, setOpen, triggerRef, menuId } = useDropdownCtx();
  if (!isValidElement(children)) {
    throw new Error(
      "Dropdown.Trigger requires exactly one React element child",
    );
  }
  return cloneElement(children, {
    ref: triggerRef as React.Ref<unknown>,
    onClick: (e: React.MouseEvent) => {
      children.props.onClick?.(e);
      setOpen(!open);
    },
    "aria-haspopup": popupRole,
    "aria-expanded": open,
    "aria-controls": menuId,
  });
}

export interface DropdownMenuProps {
  children: ReactNode;
  className?: string;
  
  width?: string | number;
  
  autoFocus?: boolean;
  
  role?: "menu" | "dialog";
  ariaLabel?: string;
  
  placement?: "vertical" | "side";
}

function Menu({
  children,
  className,
  width,
  autoFocus = false,
  role = "menu",
  ariaLabel,
  placement = "vertical",
}: DropdownMenuProps) {
  const { open, menuId, align, triggerRef, menuRef } = useDropdownCtx();

  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    maxHeight: number;
  } | null>(null);
  const positioned = pos !== null;
  const focusedOnOpen = useRef(false);
  useEffect(() => {
    if (!open) focusedOnOpen.current = false;
    if (open && pos && autoFocus && !focusedOnOpen.current) {
      menuRef.current
        ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
        ?.focus();
      focusedOnOpen.current = true;
    }
  }, [open, pos, autoFocus, menuRef]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const gap = 4;
      const margin = 8;
      const panelWidth = menuRef.current?.offsetWidth || 400;
      if (
        placement === "side" &&
        r.right + gap + panelWidth <= window.innerWidth - margin
      ) {
        const panelHeight = menuRef.current?.offsetHeight || 0;
        setPos({
          left: r.right + gap,
          top: Math.max(
            margin,
            Math.min(r.top, window.innerHeight - margin - panelHeight),
          ),
          maxHeight: window.innerHeight - margin * 2,
        });
        return;
      }
      const spaceBelow = window.innerHeight - r.bottom - margin;
      const spaceAbove = r.top - margin;

      const below = spaceBelow >= spaceAbove;
      const horizontal =
        align === "end"
          ? { right: window.innerWidth - r.right }
          : {
              left:
                placement === "side"
                  ? Math.max(
                      margin,
                      Math.min(r.left, window.innerWidth - margin - panelWidth),
                    )
                  : r.left,
            };
      setPos({
        ...horizontal,
        ...(below
          ? { top: r.bottom + gap }
          : { bottom: window.innerHeight - r.top + gap }),
        maxHeight: Math.max(0, (below ? spaceBelow : spaceAbove) - gap),
      });
    };
    place();
    const observer = placement === "side" ? new ResizeObserver(place) : null;
    if (menuRef.current) observer?.observe(menuRef.current);
    
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      observer?.disconnect();
    };
  }, [open, align, triggerRef, menuRef, placement, positioned]);

  if (!open || !pos) return null;
  const style: React.CSSProperties = {
    position: "fixed",

    top: pos.top ?? "auto",
    bottom: pos.bottom ?? "auto",
    left: pos.left ?? "auto",
    right: pos.right ?? "auto",
    maxHeight: pos.maxHeight,
    overflowY: role === "menu" ? "auto" : undefined,
    ...(width !== undefined
      ? { minWidth: typeof width === "number" ? `${width}px` : width }
      : {}),
  };
  return createPortal(
    <div
      id={menuId}
      role={role}
      aria-label={ariaLabel}
      ref={menuRef}
      className={["sui-dd__menu", className ?? ""].filter(Boolean).join(" ")}
      style={style}
      onKeyDown={(event) => {
        if (
          !autoFocus ||
          role !== "menu" ||
          !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
        )
          return;
        const items = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          ),
        );
        if (!items.length) return;
        event.preventDefault();
        const index = items.findIndex(
          (item) => item === document.activeElement,
        );
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
                items.length;
        items[next].focus();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

export interface DropdownItemProps {
  onSelect?: () => void;
  
  active?: boolean;
  disabled?: boolean;
  
  leading?: ReactNode;
  
  trailing?: ReactNode;
  children?: ReactNode;
  className?: string;
}

function Item({
  onSelect,
  active,
  disabled,
  leading,
  trailing,
  children,
  className,
}: DropdownItemProps) {
  const { setOpen } = useDropdownCtx();
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      aria-current={active ? "true" : undefined}
      className={[
        "sui-dd__item",
        active ? "is-active" : "",
        disabled ? "is-disabled" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={() => {
        if (disabled) return;
        onSelect?.();
        setOpen(false);
      }}
    >
      {leading && <span className="sui-dd__item-leading">{leading}</span>}
      <span className="sui-dd__item-label">{children}</span>
      {trailing && <span className="sui-dd__item-trailing">{trailing}</span>}
    </button>
  );
}

function Divider() {
  return <div className="sui-dd__divider" role="separator" aria-hidden />;
}

export const Dropdown = {
  Root,
  Trigger,
  Menu,
  Item,
  Divider,
};
