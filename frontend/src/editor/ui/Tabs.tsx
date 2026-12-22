import type { ReactNode } from "react";
import "@editor/ui/Tabs.css";

export interface TabItem<K extends string = string> {
  
  key: K;
  label: ReactNode;
  
  count?: number;
  
  accentColor?: string;
  
  dotColor?: string;
  disabled?: boolean;
}

export interface TabsProps<K extends string = string> {
  items: TabItem<K>[];
  activeKey: K;
  onChange: (key: K) => void;
  
  variant?: "pill" | "underline";
  
  ariaLabel?: string;
  className?: string;
}

export function Tabs<K extends string = string>({
  items,
  activeKey,
  onChange,
  variant = "pill",
  ariaLabel,
  className,
}: TabsProps<K>) {
  return (

    <div
      className={["sui-tabs", `sui-tabs--${variant}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
      role="group"
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey && !item.disabled;
        const styleVars =
          isActive && item.accentColor
            ? ({ "--sui-tab-accent": item.accentColor } as React.CSSProperties)
            : undefined;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={isActive}
            disabled={item.disabled}
            aria-disabled={item.disabled || undefined}
            className={
              "sui-tabs__tab" +
              (isActive ? " is-active" : "") +
              (item.disabled ? " is-disabled" : "")
            }
            style={styleVars}
            onClick={() => {
              if (item.disabled) return;
              onChange(item.key);
            }}
          >
            {item.dotColor && (
              <span
                className="sui-tabs__dot"
                style={{ background: item.dotColor }}
                aria-hidden
              />
            )}
            <span className="sui-tabs__label">{item.label}</span>
            {item.count !== undefined && (
              <span className="sui-tabs__count">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
