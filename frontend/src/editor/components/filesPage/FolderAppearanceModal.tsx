import { useTranslation } from "react-i18next";

import { Modal } from "@editor/ui/Modal";
import { Button } from "@editor/ui/Button";
import { FolderRecord } from "@editor/types/folder";
import { FolderAppearancePicker } from "@editor/components/filesPage/FolderAppearancePicker";
import { PrivateContent } from "@editor/components/shared/PrivateContent";

interface FolderAppearanceModalProps {
  
  folder: FolderRecord | null;
  onClose: () => void;
  onChange: (next: { color?: string; icon?: string | null }) => void;
  disabled?: boolean;
}

export function FolderAppearanceModal({
  folder,
  onClose,
  onChange,
  disabled = false,
}: FolderAppearanceModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={Boolean(folder)}
      onClose={onClose}
      width="sm"
      title={t("filesPage.appearance.title", "Appearance")}
      subtitle={folder && <PrivateContent>{folder.name}</PrivateContent>}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t("filesPage.appearance.done", "Done")}
        </Button>
      }
    >
      {folder && (
        <FolderAppearancePicker
          folder={folder}
          onChange={onChange}
          disabled={disabled}
        />
      )}
    </Modal>
  );
}

export default FolderAppearanceModal;
