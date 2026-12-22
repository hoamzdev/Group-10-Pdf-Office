import { useState } from "react";
import { useTranslation } from "react-i18next";
import EncryptedPdfUnlockModal from "@editor/components/shared/EncryptedPdfUnlockModal";
import { refreshNotificationsNow } from "@editor/hooks/useNotifications";
import { closesPanelFor } from "@editor/components/notifications/notificationActions";
import type { PasswordPrompt } from "@editor/components/notifications/NotificationItem";

export function useNotificationPasswordPrompt(closePanel: () => void) {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState<PasswordPrompt | null>(null);
  
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setPrompt(null);
    setPassword("");
    setError(null);
  };

  const submit = async () => {
    if (!prompt || busy || password === "") return;
    setBusy(true);
    setError(null);
    const outcome = await prompt.spec.run(prompt.context, password);
    setBusy(false);
    
    if (outcome && !outcome.ok) {
      setError(
        outcome.message ??
          t(
            "notifications.action.failed",
            "That did not work. Try again in a moment.",
          ),
      );
      return;
    }
    close();
    
    refreshNotificationsNow();
    if (closesPanelFor(prompt.spec, prompt.context)) closePanel();
  };

  return {
    requestPassword: setPrompt,
    
    promptModal: (
      <EncryptedPdfUnlockModal
        opened={prompt !== null}
        fileName={prompt?.rowTitle}
        password={password}
        errorMessage={error}
        isProcessing={busy}
        confirmLabel={
          prompt
            ? t(prompt.offer.labelKey, prompt.offer.defaultLabel)
            : undefined
        }
        onPasswordChange={setPassword}
        onUnlock={() => void submit()}
        onSkip={close}
      />
    ),
  };
}
