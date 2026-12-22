import { useEffect, useState } from "react";
import { Alert, Select, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@editor/components/shared/config/SettingsCard";
import { Icon } from "@editor/ui/Icon";
import {
  aiError,
  aiService,
  type AiSettings,
} from "@editor/services/aiService";
import { isCliProvider, type CliProvider } from "@editor/services/aiCliService";
import "./AccountCards.css";
import { AiCliSettings } from "./AiCliSettings";

export function AiSettingsCard() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [provider, setProvider] = useState<CliProvider>("antigravity");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void aiService
      .settings(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setSettings(value);
        setProvider(isCliProvider(value.provider) ? value.provider : "antigravity");
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(aiError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <SettingsCard
      id="ai-settings"
      title={t("ai.settings.title", "AI assistant")}
      description={t(
        "ai.settings.description",
        "Connect your Google account to chat with your PDFs.",
      )}
    >
      <div className="account-ai-card">
        <div className="account-ai-card__intro">
          <span className="account-ai-card__icon">
            <Icon name="sparkles" size={24} />
          </span>
          <div>
            <h3>{t("ai.settings.heading", "Your documents. Your AI.")}</h3>
            <p>
              {t(
                "ai.settings.subtitle",
                "Ask about a PDF and get things done with a message.",
              )}
            </p>
          </div>
          <span
            className="account-ai-card__status"
            data-ready={settings?.configured || undefined}
          >
            {settings?.configured
              ? t("ai.settings.configured", "Configured")
              : t("ai.settings.notConfigured", "Not connected")}
          </span>
        </div>
        <Stack gap="md" className="account-ai-card__form">
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          {settings && !settings.available && (
            <Alert color="yellow">
              {t(
                "ai.settings.unavailable",
                "AI is disabled on this server.",
              )}
            </Alert>
          )}
          <Select
            label={t("ai.settings.provider", "Provider")}
            value={provider}
            allowDeselect={false}
            disabled={busy || !settings?.available}
            data={[
              { value: "antigravity", label: "Google · Đăng nhập tài khoản" },
            ]}
            onChange={(value) => {
              if (value && isCliProvider(value)) setProvider(value);
            }}
          />
          <AiCliSettings
            key={provider}
            provider={provider}
            settings={settings}
            onSaved={(value) => setSettings(value)}
          />
        </Stack>
      </div>
    </SettingsCard>
  );
}
