import { Menu } from "@mantine/core";
import { Icon } from "@editor/ui/Icon";
import { useTranslation } from "react-i18next";
import { HVHFileStub } from "@editor/types/fileContext";
import { useOpenInNewWindow } from "@editor/extensions/openInNewWindow";

interface OpenInNewWindowMenuItemProps {
  file: HVHFileStub;
  disabled?: boolean;
}

export function OpenInNewWindowMenuItem({
  file,
  disabled = false,
}: OpenInNewWindowMenuItemProps) {
  const { t } = useTranslation();
  const { canOpenInNewWindow, openInNewWindow } = useOpenInNewWindow();

  if (!canOpenInNewWindow(file)) return null;

  return (
    <Menu.Item
      disabled={disabled}
      leftSection={<Icon name="external-link" size={20} />}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) openInNewWindow(file);
      }}
    >
      {t("openInNewWindow", "Open in new window")}
    </Menu.Item>
  );
}
