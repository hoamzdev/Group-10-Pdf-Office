import { Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";
import { PrivateContent } from "@editor/components/shared/PrivateContent";

export interface CloseFileEntry {
  
  id: string;
  name: string;
}

export interface CloseFilesConfirmModalProps {
  opened: boolean;
  message: string;
  files: CloseFileEntry[];
  
  closeLabel: string;
  onClose: () => void;
  onCancel: () => void;
  
  onSave?: () => void;
}

export function CloseFilesConfirmModal({
  opened,
  message,
  files,
  closeLabel,
  onClose,
  onCancel,
  onSave,
}: CloseFilesConfirmModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      opened={opened}
      onClose={onCancel}
      title={t("confirmClose", "Confirm Close")}
      centered
      size="auto"
    >
      <Stack gap="md">
        <Text size="md">{message}</Text>
        {files.map((file) => (
          <Text key={file.id} size="sm" c="dimmed" fw={500}>
            <PrivateContent>{file.name}</PrivateContent>
          </Text>
        ))}
        <Group justify="flex-end" gap="sm">
          <Button variant="secondary" onClick={onCancel}>
            {t("confirmCloseCancel", "Cancel")}
          </Button>
          <Button accent="danger" onClick={onClose}>
            {closeLabel}
          </Button>
          {onSave && (
            <Button onClick={onSave}>
              {t("confirmCloseSave", "Save and close")}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
