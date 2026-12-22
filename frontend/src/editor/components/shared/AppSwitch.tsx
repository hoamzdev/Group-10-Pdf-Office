import { useTranslation } from "react-i18next";
import { Dropdown } from "@editor/ui";
import { BrandMark } from "@editor/components/shared/BrandMark";

export type AppSwitchTarget = "editor" | "processor";

interface AppSwitchMenuItemsProps {
  
  current: AppSwitchTarget;
  
  onSwitch: (app: AppSwitchTarget) => void;
}

export function AppSwitchMenuItems({
  current,
  onSwitch,
}: AppSwitchMenuItemsProps) {
  const { t } = useTranslation();
  const apps: Array<{ id: AppSwitchTarget; label: string }> = [
    {
      id: "processor",
      label: t("portal.shell.sidebar.appProcessor", "Processor"),
    },
    { id: "editor", label: t("portal.shell.sidebar.appEditor", "Editor") },
  ];
  return (
    <>
      {apps.map((app) => (
        <Dropdown.Item
          key={app.id}
          active={current === app.id}
          onSelect={app.id === current ? undefined : () => onSwitch(app.id)}
          leading={<BrandMark height="1.125rem" />}
        >
          {app.label}
        </Dropdown.Item>
      ))}
    </>
  );
}
