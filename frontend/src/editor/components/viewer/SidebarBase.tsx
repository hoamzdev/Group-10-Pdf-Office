import { useState, type ReactNode } from "react";
import { Box, ScrollArea, Text, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { ActionIcon } from "@editor/ui/ActionIcon";
import "@editor/components/viewer/SidebarBase.css";

import { Icon, isIconName, type IconName } from "@editor/ui/Icon";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";
export const SIDEBAR_WIDTH = "15rem";

export interface SidebarBaseProps {
  
  title: ReactNode;
  
  icon: IconName | ReactNode;
  
  rightOffset?: string;

  side?: "left" | "right";

  visible?: boolean;
  
  className?: string;
  
  onClose?: () => void;
  
  closeLabel?: string;
  
  headerActions?: ReactNode;
  
  searchTerm?: string;
  
  searchPlaceholder?: string;
  
  onSearchChange?: (value: string) => void;
  
  viewportRef?: React.Ref<HTMLDivElement>;
  
  children: ReactNode;
}

export function SidebarBase({
  title,
  icon,
  rightOffset = "0rem",
  side = "right",
  visible = true,
  className = "",
  onClose,
  closeLabel,
  headerActions,
  searchTerm,
  searchPlaceholder,
  onSearchChange,
  viewportRef,
  children,
}: SidebarBaseProps) {
  const { t } = useTranslation();
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const resolvedCloseLabel =
    closeLabel ?? t("viewer.sidebar.close", "Close sidebar");

  if (!visible) {
    return null;
  }

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const sidebar = event.currentTarget.parentElement;
    const startWidth = sidebar?.getBoundingClientRect().width ?? 240;
    const onMove = (moveEvent: PointerEvent) => {
      const delta =
        side === "left"
          ? moveEvent.clientX - startX
          : startX - moveEvent.clientX;
      const next = Math.min(520, Math.max(220, startWidth + delta));
      setCustomWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const renderIcon = isIconName(icon) ? (
    <Icon name={icon} size="1.1rem" />
  ) : (
    icon
  );

  return (
    <Box
      className={[
        "sidebar-base",
        side === "left" ? "sidebar-base--left" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        position: "fixed",
        ...(side === "left" ? { left: rightOffset } : { right: rightOffset }),
        top: 0,
        bottom: 0,
        width: customWidth ? `${customWidth}px` : SIDEBAR_WIDTH,
        zIndex: 998,
      }}
    >
      <div
        className="sidebar-base__resize-handle"
        onPointerDown={startResize}
        role="separator"
        aria-orientation="vertical"
      />
      <div className="sidebar-base__header">
        <div className="sidebar-base__header-title">
          <span className="sidebar-base__header-icon">{renderIcon}</span>
          <Text fw={600} size="sm" tt="uppercase" lts={0.5}>
            {title}
          </Text>
        </div>
        <Box style={{ display: "flex", alignItems: "center", gap: 2 }}>
          {headerActions}
          {onClose && (
            <ActionIcon
              variant="tertiary"
              accent="neutral"
              size="sm"
              onClick={onClose}
              aria-label={resolvedCloseLabel}
              title={resolvedCloseLabel}
            >
              <Icon name="x" size="1.1rem" />
            </ActionIcon>
          )}
        </Box>
      </div>

      {onSearchChange !== undefined && (
        <Box px="sm" pb="sm" className="sidebar-base__search">
          <TextInput
            value={searchTerm ?? ""}
            className={privateContentClassName}
            placeholder={
              searchPlaceholder ??
              t("viewer.sidebar.searchPlaceholder", "Search...")
            }
            onChange={(e) => onSearchChange(e.currentTarget.value)}
            leftSection={<Icon name="search" size="1.1rem" />}
            size="xs"
          />
        </Box>
      )}

      <ScrollArea style={{ flex: 1 }} viewportRef={viewportRef}>
        <Box p="sm" className="sidebar-base__content">
          {children}
        </Box>
      </ScrollArea>
    </Box>
  );
}
