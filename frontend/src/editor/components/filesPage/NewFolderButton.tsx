import { Icon } from "@editor/ui/Icon";
import type { ReactNode } from "react";
import { Menu, Tooltip } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { ActionIcon } from "@editor/ui/ActionIcon";
import { Button } from "@editor/ui/Button";
import type { FolderId, FolderKind } from "@editor/types/folder";

export interface NewFolderButtonProps {
  label: string;
  size?: "sm" | "md";
  
  trigger?: "labelled" | "icon" | "row";
  
  testId?: string;
  
  disabledReason?: string | null;
  
  currentFolderId: FolderId | null;
  
  allowKindSelection?: boolean;
  
  canAddLocalFolder: boolean;
  localFolderLabel?: string;
  onAddLocalFolder: () => void;
  
  returnFocus?: boolean;
  onOpenDialog: (parentId?: FolderId | null, kind?: FolderKind) => void;
}

export function NewFolderButton({
  label,
  size = "sm",
  trigger = "labelled",
  testId,
  disabledReason,
  currentFolderId,
  allowKindSelection = false,
  canAddLocalFolder,
  localFolderLabel,
  onAddLocalFolder,
  returnFocus = true,
  onOpenDialog,
}: NewFolderButtonProps): ReactNode {
  const { t } = useTranslation();
  const iconOnly = trigger === "icon";
  const asRow = trigger === "row";

  const row = (onClick?: () => void) => (
    <div
      className={`file-sidebar-action-row${disabledReason ? " disabled" : ""}`}
      data-testid={testId}
      role="button"
      tabIndex={disabledReason ? -1 : 0}
      aria-disabled={Boolean(disabledReason)}
      aria-label={label}
      onClick={disabledReason ? undefined : onClick}

      onKeyDown={(e) => {
        if (disabledReason) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
    >
      <span className="file-sidebar-action-icon">
        <Icon name="folder-plus" />
      </span>
      <span className="file-sidebar-action-label sidebar-content-fade">
        {label}
      </span>
    </div>
  );

  if (disabledReason) {
    return (
      <Tooltip
        label={disabledReason}
        withinPortal
        multiline
        w={260}
        position={asRow ? "right" : undefined}
      >
        {/* Wrapped so the tooltip still opens while the button is disabled. */}
        <span style={{ display: asRow ? "block" : "inline-flex" }}>
          {asRow ? (
            row()
          ) : iconOnly ? (
            <ActionIcon
              variant="tertiary"
              size="sm"
              disabled
              aria-label={label}
              style={{ pointerEvents: "auto" }}
            >
              <Icon name="folder-plus" size={20} />
            </ActionIcon>
          ) : (
            <Button
              variant="secondary"
              size={size}
              leftSection={<Icon name="folder-plus" size={20} />}
              disabled
              style={{ pointerEvents: "auto" }}
            >
              {label}
            </Button>
          )}
        </span>
      </Tooltip>
    );
  }

  if ((!allowKindSelection && currentFolderId !== null) || !canAddLocalFolder) {
    const open = () =>
      currentFolderId !== null ? onOpenDialog() : onOpenDialog(null, "virtual");
    if (asRow) {
      return row(open);
    }
    if (iconOnly) {
      return (
        <Tooltip label={label} withinPortal>
          <ActionIcon
            variant="tertiary"
            size="sm"
            aria-label={label}
            onClick={open}
          >
            <Icon name="folder-plus" size={20} />
          </ActionIcon>
        </Tooltip>
      );
    }
    return (
      <Button
        variant="secondary"
        size={size}
        leftSection={<Icon name="folder-plus" size={20} />}
        onClick={() =>
          currentFolderId !== null
            ? onOpenDialog()
            : onOpenDialog(null, "virtual")
        }
      >
        {label}
      </Button>
    );
  }

  return (
    <Menu
      shadow="md"
      position="bottom-end"
      withinPortal
      returnFocus={returnFocus}
    >
      <Menu.Target>
        {asRow ? (
          row()
        ) : iconOnly ? (
          <Tooltip label={label} withinPortal>
            <ActionIcon variant="tertiary" size="sm" aria-label={label}>
              <Icon name="folder-plus" size={20} />
            </ActionIcon>
          </Tooltip>
        ) : (
          <Button
            variant="secondary"
            size={size}
            leftSection={<Icon name="folder-plus" size={20} />}
            rightSection={<Icon name="chevron-down" size={20} />}
          >
            {label}
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          leftSection={
            <Icon
              name="folder-up"
              size={20}
              style={{ marginRight: "0.3rem" }}
            />
          }
          onClick={onAddLocalFolder}
        >
          {localFolderLabel ??
            t("filesPage.newFolderMenu.addExisting", "Add local folder")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
