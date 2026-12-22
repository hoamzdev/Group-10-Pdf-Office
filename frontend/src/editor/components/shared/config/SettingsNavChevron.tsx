import { Icon } from "@editor/ui/Icon";
interface SettingsNavChevronProps {
  
  show: boolean;
}

export function SettingsNavChevron({ show }: SettingsNavChevronProps) {
  if (!show) return null;

  return (
    <Icon name="chevron-right" size={"1.25rem"} className="modal-nav-chevron" />
  );
}

export default SettingsNavChevron;
