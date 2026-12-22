import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { Button } from "@editor/ui/Button";

interface WorkbenchBarToolbarHandleProps {
  isMobile: boolean;
  
  expanded: boolean;
  onToggleExpanded: () => void;
  
  onRetract?: () => void;
}

export default function WorkbenchBarToolbarHandle({
  isMobile,
  expanded,
  onToggleExpanded,
  onRetract,
}: WorkbenchBarToolbarHandleProps) {
  const { t } = useTranslation();

  if (isMobile) {
    return (
      <Button
        type="button"
        variant="quiet"
        size="lg"
        className="workbench-bar-toolbar-handle workbench-bar-toolbar-handle-expand"
        onClick={onToggleExpanded}
        aria-expanded={expanded}
        aria-label={
          expanded
            ? t("workbenchBar.showFewerTools", "Collapse toolbar")
            : t("workbenchBar.showAllTools", "Show all tools")
        }
        leftSection={
          expanded ? (
            <Icon name="chevron-up" size={"1.25rem"} />
          ) : (
            <Icon name="chevron-down" size={"1.25rem"} />
          )
        }
      />
    );
  }

  if (!onRetract) return null;

  return (
    <Button
      type="button"
      variant="quiet"
      className="workbench-bar-toolbar-handle workbench-bar-toolbar-handle-retract"
      onClick={onRetract}
      aria-expanded
      aria-label={t("workbenchBar.hideToolbar", "Hide toolbar")}
      title={t("workbenchBar.hideToolbar", "Hide toolbar")}
      leftSection={<Icon name="chevron-up" size={"1rem"} />}
    />
  );
}
