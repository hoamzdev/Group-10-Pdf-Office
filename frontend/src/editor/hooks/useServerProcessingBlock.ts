import { useTranslation } from "react-i18next";
import { useConnectedServer } from "@editor/hooks/useConnectedServer";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";

export function useServerProcessingBlock(): string | null {
  const { t } = useTranslation();
  const connected = useConnectedServer();
  if (useLocalProcessingOnly())
    return t(
      "desktopPrivacy.blocked",
      "Your administrator requires documents to stay on this device. This feature is unavailable.",
    );
  if (connected) return null;
  return t(
    "filesPage.processing.blockedNeedsConnection",
    "Sign in to HVH PDF Cloud or connect a self-hosted server to process folders.",
  );
}
