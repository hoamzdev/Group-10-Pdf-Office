import { aiCliService, isCliProvider } from "./aiCliService";
import {
  loadAiCredentials,
  saveAiCredentials,
  removeAiCredentials,
} from "./aiCredentialStore";

export type AiProvider = "antigravity";
export interface AiSettings {
  configured: boolean;
  available: boolean;
  provider: AiProvider;
  model: string;
  effort?: string;
}
export interface AiModelOption { id: string; name: string }
export interface AiTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AiArtifact {
  filename: string;
  mediaType: string;
  base64: string;
  mode?: "in-place" | "new-file";
}
export interface AiReply {
  answer: string;
  pages: number[];
  artifact: AiArtifact | null;
}

export function aiError(error: unknown): string {
  const readMessage = (value: unknown, depth = 0): string | undefined => {
    if (depth > 4 || value == null) return undefined;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      try { return readMessage(JSON.parse(trimmed), depth + 1); } catch { /* plain message */ }
      
      return /^[{\[<]/.test(trimmed) ? undefined : trimmed;
    }
    if (typeof value !== "object") return undefined;
    const body = value as { detail?: unknown; message?: unknown; response?: { data?: unknown } };
    return readMessage(body.response?.data, depth + 1)
      ?? readMessage(body.detail, depth + 1)
      ?? readMessage(body.message, depth + 1);
  };
  return readMessage(error) ?? "Không thể thực hiện yêu cầu AI. Vui lòng thử lại.";
}

export const aiService = {
  async models(provider: AiProvider, _apiKey?: string, signal?: AbortSignal) {
    if (!isCliProvider(provider)) throw new Error("Nhà cung cấp AI không được hỗ trợ.");
    signal?.throwIfAborted();
    return aiCliService.models(provider);
  },
  async settings(signal?: AbortSignal) {
    signal?.throwIfAborted();
    const stored = await loadAiCredentials();
    signal?.throwIfAborted();
    return {
      configured: Boolean(stored),
      available: true,
      provider: stored?.provider ?? "antigravity",
      model: stored?.model ?? "",
      effort: stored?.effort ?? "default",
    } satisfies AiSettings;
  },
  async save(input: { provider: AiProvider; model: string; apiKey?: string; effort?: string }) {
    if (!isCliProvider(input.provider)) throw new Error("Nhà cung cấp AI không được hỗ trợ.");
    if (!/^[a-zA-Z0-9._:/-]{1,128}$/.test(input.model)) throw new Error("Chọn model hợp lệ cho CLI.");
    const effort = input.effort && ["default", "low", "medium", "high", "xhigh"].includes(input.effort) ? input.effort : "default";
    await aiCliService.check(input.provider);
    await saveAiCredentials({
      provider: input.provider,
      model: input.model,
      apiKey: "",
      ...(effort !== "default" ? { effort } : {}),
    });
    window.dispatchEvent(new Event("pdf-ai-settings-changed"));
    return { configured: true, available: true, provider: input.provider, model: input.model, effort } satisfies AiSettings;
  },
  async remove() {
    await removeAiCredentials();
    window.dispatchEvent(new Event("pdf-ai-settings-changed"));
  },
  async test() {
    const settings = await loadAiCredentials();
    if (!settings) throw new Error("Kết nối nhà cung cấp AI trong Cài đặt trước.");
    return aiCliService.test(settings.provider, settings.model, settings.effort);
  },
  async chatSelection(
    snippet: string,
    message: string,
    history: AiTurn[],
    signal: AbortSignal,
  ) {
    const settings = await loadAiCredentials();
    if (!settings) throw new Error("Kết nối nhà cung cấp AI trong Cài đặt trước.");
    return aiCliService.chatSelection(
      settings.provider,
      settings.model,
      snippet,
      message,
      history,
      signal,
      settings.effort,
    );
  },
  async chat(
    file: File,
    message: string,
    history: AiTurn[],
    signal: AbortSignal,
  ) {
    const settings = await loadAiCredentials();
    if (!settings) throw new Error("Kết nối nhà cung cấp AI trong Cài đặt trước.");
    return aiCliService.chat(settings.provider, settings.model, file, message, history, signal, settings.effort);
  },
};
