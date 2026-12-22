import { ReactNode } from "react";
import { Modal, Stack, Text, Box, Alert } from "@mantine/core";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@editor/ui/Icon";
import { Z_INDEX_OVER_FILE_MANAGER_MODAL } from "@editor/styles/zIndex";
import { useMobileTransferSession } from "@editor/hooks/useMobileTransferSession";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

interface MobileTransferModalProps {
  opened: boolean;
  onClose: () => void;
  
  routePath: string;
  
  onFileReceived: (file: File) => void | Promise<void>;
  title: string;
  description: string;
  instructions: string;
  expiryWarningTitle: string;
  
  formatExpiryWarning: (seconds: number) => string;
  errorTitle: string;
  sessionCreateErrorMessage: string;
  pollingErrorMessage: string;
  
  renderReceived?: (count: number) => ReactNode;
  
  qrTitle?: string;
  qrSize?: number;
}

export default function MobileTransferModal({
  opened,
  onClose,
  routePath,
  onFileReceived,
  title,
  description,
  instructions,
  expiryWarningTitle,
  formatExpiryWarning,
  errorTitle,
  sessionCreateErrorMessage,
  pollingErrorMessage,
  renderReceived,
  qrTitle = title,
  qrSize = 240,
}: MobileTransferModalProps) {
  const { mobileUrl, filesReceived, error, timeRemaining, showExpiryWarning } =
    useMobileTransferSession({
      active: opened,
      routePath,
      onFileReceived,
      sessionCreateErrorMessage,
      pollingErrorMessage,
    });

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      centered
      size="md"
      radius="lg"
      zIndex={Z_INDEX_OVER_FILE_MANAGER_MODAL}
      overlayProps={{ opacity: 0.35, blur: 2 }}
      styles={{ body: { paddingTop: "1.5rem" } }}
    >
      <Stack gap="md">
        <Alert
          icon={<Icon name="info" size={"1rem"} />}
          color="blue"
          variant="light"
        >
          <Text size="sm">{description}</Text>
        </Alert>

        {showExpiryWarning && timeRemaining !== null && (
          <Alert
            icon={<Icon name="triangle-alert" size={"1rem"} />}
            title={expiryWarningTitle}
            color="orange"
          >
            <Text size="sm">
              {formatExpiryWarning(Math.ceil(timeRemaining / 1000))}
            </Text>
          </Alert>
        )}

        {error && (
          <Alert
            icon={<Icon name="circle-alert" size={"1rem"} />}
            title={errorTitle}
            color="red"
          >
            <Text size="sm">{error}</Text>
          </Alert>
        )}

        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <Box
            className={privateContentClassName}
            style={{
              padding: "1.5rem",
              background: "white",
              borderRadius: "8px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <QRCodeSVG
              value={mobileUrl}
              size={qrSize}
              level="H"
              includeMargin
              title={qrTitle}
            />
          </Box>

          {filesReceived > 0 && renderReceived?.(filesReceived)}

          <Text size="xs" c="dimmed" ta="center" style={{ maxWidth: "300px" }}>
            {instructions}
          </Text>

          <Text
            size="xs"
            c="dimmed"
            className={privateContentClassName}
            style={{
              wordBreak: "break-all",
              textAlign: "center",
              fontFamily: "monospace",
            }}
          >
            {mobileUrl}
          </Text>
        </Box>
      </Stack>
    </Modal>
  );
}
