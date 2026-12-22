import { invoke, isTauri } from "@tauri-apps/api/core";

export interface AiCredentials {
  provider: "antigravity";
  model: string;
  apiKey: string;
  effort?: string;
}
let browserSession: AiCredentials | null = null;

export async function loadAiCredentials(): Promise<AiCredentials | null> {
  if (!isTauri()) return browserSession;
  const raw = await invoke<string | null>("get_ai_settings");
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    record.provider !== "antigravity" ||
    typeof record.model !== "string" ||
    typeof record.apiKey !== "string"
  )
    return null;
  return record as unknown as AiCredentials;
}
export async function saveAiCredentials(value: AiCredentials): Promise<void> {
  if (isTauri())
    await invoke("save_ai_settings", { settings: JSON.stringify(value) });
  else browserSession = value;
}
export async function removeAiCredentials(): Promise<void> {
  if (isTauri()) await invoke("delete_ai_settings");
  browserSession = null;
}
