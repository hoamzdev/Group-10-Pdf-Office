import React, { useState } from "react";
import { Icon } from "@editor/ui/Icon";
import { Menu } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { FolderRecord } from "@editor/types/folder";
import { ProcessingFolderState } from "@editor/hooks/useProcessingFolders";
import { FolderAppearanceModal } from "@editor/components/filesPage/FolderAppearanceModal";
import { ProcessingMenuItems } from "@editor/components/filesPage/ProcessingMenuItems";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Button } from "@editor/ui/Button";

interface FolderMenuProps {
  folder: FolderRecord;
  processing: ProcessingFolderState | undefined;
  
  continuous: boolean;
  
  isMount: boolean;
  
  canUnmount: boolean;
  editsDisabled: boolean;
  editsDisabledHint?: string;
  
  processingBlock?: string | null;
  onStartProcessing: () => void;
  onRunProcessing: () => void;
  onStopProcessing: () => void;
  onResumeProcessing: () => void;
  onRemoveProcessing: () => void;
  onEditProcessing: () => void;
  
  onRevertAll?: () => void;
  onRename: () => void;
  onChangeAppearance: (appearance: {
    color?: string;
    icon?: string | null;
  }) => void;
  onDelete: () => void;
  
  onOpen?: () => void;
  variant?: "toolbar" | "kebab";
  
  triggerRef?: React.Ref<HTMLButtonElement>;
}

export function FolderMenu({
  folder,
  processing,
  continuous,
  isMount,
  canUnmount,
  editsDisabled,
  editsDisabledHint,
  processingBlock,
  onStartProcessing,
  onRunProcessing,
  onStopProcessing,
  onResumeProcessing,
  onRemoveProcessing,
  onEditProcessing,
  onRevertAll,
  onRename,
  onChangeAppearance,
  onDelete,
  onOpen,
  variant = "toolbar",
  triggerRef,
}: FolderMenuProps) {
  const { t } = useTranslation();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const settingsLabel = t("filesPage.folderSettings", "Folder settings");

  return (
    <>
      <Menu
        shadow="md"
        width={300}
        position={variant === "kebab" ? "bottom-end" : "bottom-start"}
        withinPortal
      >
        <Menu.Target>
          {variant === "kebab" ? (
            <ActionIcon
              ref={triggerRef}
              variant="tertiary"
              size="sm"
              onClick={(e) => e.stopPropagation()}
              aria-label={t("filesPage.folderMenu", "Folder actions")}
            >
              <Icon name="ellipsis-vertical" size={20} />
            </ActionIcon>
          ) : (
            <Button
              ref={triggerRef}
              size="sm"
              variant="tertiary"
              shape="pill"
              className="files-page-toolbar-bulk-trigger"
              leftSection={<Icon name="settings" size={"1.1rem"} />}
              rightSection={<Icon name="chevron-down" size={"1.1rem"} />}
              aria-label={settingsLabel}
            >
              {settingsLabel}
            </Button>
          )}
        </Menu.Target>
        <Menu.Dropdown>
          {onOpen && (
            <Menu.Item
              leftSection={<Icon name="external-link" size={"1.1rem"} />}
              onClick={onOpen}
            >
              {t("filesPage.open", "Open")}
            </Menu.Item>
          )}
          {!isMount && (
            <>
              <Menu.Label>{t("filesPage.folder", "Folder")}</Menu.Label>
              <Menu.Item
                leftSection={<Icon name="file-pen" size={"1.1rem"} />}
                onClick={onRename}
                disabled={editsDisabled}
                title={editsDisabled ? editsDisabledHint : undefined}
              >
                {t("filesPage.rename", "Rename")}
              </Menu.Item>
              <Menu.Item
                leftSection={<Icon name="palette" size={"1.1rem"} />}
                onClick={() => setAppearanceOpen(true)}
                disabled={editsDisabled}
                title={editsDisabled ? editsDisabledHint : undefined}
              >
                {t("filesPage.appearance.edit", "Appearance…")}
              </Menu.Item>
              <Menu.Divider />
            </>
          )}
          <ProcessingMenuItems
            processing={processing}
            continuous={continuous}
            disabled={editsDisabled || Boolean(processingBlock)}
            disabledHint={processingBlock ?? editsDisabledHint}
            onRun={onRunProcessing}
            onStop={onStopProcessing}
            onStart={onStartProcessing}
            onResume={onResumeProcessing}
            onEdit={onEditProcessing}
            onRemove={onRemoveProcessing}
            onRevertAll={onRevertAll}
          />
          {(!isMount || canUnmount) && (
            <>
              <Menu.Divider />
              <Menu.Item
                color="red"
                leftSection={<Icon name="trash" size={"1.1rem"} />}
                onClick={onDelete}
                disabled={editsDisabled}
                title={editsDisabled ? editsDisabledHint : undefined}
              >
                {isMount
                  ? t("filesPage.removeLocalFolder", "Unmount from HVH PDF")
                  : t("filesPage.deleteFolder", "Delete folder")}
              </Menu.Item>
            </>
          )}
        </Menu.Dropdown>
      </Menu>
      <FolderAppearanceModal
        folder={appearanceOpen ? folder : null}
        onClose={() => setAppearanceOpen(false)}
        onChange={onChangeAppearance}
        disabled={editsDisabled}
      />
    </>
  );
}

export default FolderMenu;
