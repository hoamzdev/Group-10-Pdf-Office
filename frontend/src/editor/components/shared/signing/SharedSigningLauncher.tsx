import { Badge, Stack, Text } from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { useGroupSigningEnabled } from "@editor/hooks/useGroupSigningEnabled";
import { useSigningSessions } from "@editor/hooks/signing/useSigningSessions";
import { useOpenSigning } from "@editor/hooks/signing/useOpenSigning";

export default function SharedSigningLauncher() {
  const { t } = useTranslation();
  const groupSigningEnabled = useGroupSigningEnabled();
  const openSigning = useOpenSigning();

  const { signRequests } = useSigningSessions({
    enabled: groupSigningEnabled,
  });
  const pendingCount = signRequests.filter(
    (req) =>
      !req.finalized &&
      req.myStatus !== "SIGNED" &&
      req.myStatus !== "DECLINED",
  ).length;

  if (!groupSigningEnabled) return null;

  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        {t(
          "sign.sharedSigningStepDesc",
          "Send this document to others to sign instead of signing it yourself.",
        )}
      </Text>
      <Button
        fullWidth
        variant="tertiary"
        leftSection={<Icon name="users-plus" size={"1.1rem"} />}
        rightSection={
          pendingCount > 0 ? (
            <Badge size="sm" circle variant="filled" color="red">
              {pendingCount}
            </Badge>
          ) : undefined
        }
        onClick={() => openSigning("create")}
      >
        {t("sign.sharedSigningOpen", "Open shared signing")}
      </Button>
    </Stack>
  );
}
