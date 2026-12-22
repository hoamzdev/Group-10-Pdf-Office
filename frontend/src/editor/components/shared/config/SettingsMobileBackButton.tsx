import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { ActionIcon } from "@editor/ui/ActionIcon";

interface SettingsMobileBackButtonProps {
  
  show: boolean;
  onClick: () => void;
}

export function SettingsMobileBackButton({
  show,
  onClick,
}: SettingsMobileBackButtonProps) {
  const { t } = useTranslation();

  if (!show) return null;

  return (
    <ActionIcon
      variant="tertiary"
      onClick={onClick}
      aria-label={t("settings.backToSections", "All settings")}
    >
      <Icon name="arrow-left" size={"1.25rem"} />
    </ActionIcon>
  );
}

export default SettingsMobileBackButton;
