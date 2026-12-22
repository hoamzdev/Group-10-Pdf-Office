import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), post: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: mocks.invoke,
}));
vi.mock("@editor/services/apiClient", () => ({
  default: { post: mocks.post },
}));
import { aiService, aiError } from "./aiService";

let vault: string | null;
beforeEach(() => {
  vi.clearAllMocks();
  vault = null;
  mocks.invoke.mockImplementation(
    async (command: string, input?: { settings: string }) => {
      if (command === "get_ai_settings") return vault;
      if (command === "save_ai_settings") vault = input!.settings;
      if (command === "delete_ai_settings") vault = null;
      return null;
    },
  );
  mocks.post.mockResolvedValue({
    data: { prompt: "prompt", pages: [], result: { answer: "OK", pages: [], artifact: null } },
  });
});

describe("CLI-only AI settings", () => {
  it("saves a CLI account in the native vault and tests it via Tauri CLI", async () => {
    const invoke = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (command, input) => {
      if (command === "ai_cli_run") return "hello";
      return invoke(command, input);
    });
    await aiService.save({ provider: "antigravity", model: "default", apiKey: "" });
    expect(JSON.parse(vault!)).toEqual({ provider: "antigravity", model: "default", apiKey: "" });
    expect((await aiService.settings()).provider).toBe("antigravity");
    await aiService.test();
    expect(mocks.invoke).toHaveBeenCalledWith("ai_cli_check", { provider: "antigravity" });
    expect(mocks.invoke).toHaveBeenCalledWith("ai_cli_run", expect.objectContaining({ provider: "antigravity", model: "default" }));
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("extracts the readable message from desktop ProblemDetail JSON", () => {
    const message = "Không tải được danh sách model.";
    const body = JSON.stringify({ status: 400, error: "ai_models_failed", detail: message });
    expect(aiError({ response: { data: body }, message: body })).toBe(message);
    expect(aiError(body)).toBe(message);
    expect(aiError({ response: { data: { detail: message } } })).toBe(message);
    expect(aiError(new Error("Connection failed"))).toBe("Connection failed");
    expect(aiError(null)).toBe("Không thể thực hiện yêu cầu AI. Vui lòng thử lại.");
    expect(aiError("<html>Bad gateway</html>")).not.toContain("<html>");
  });

  it("loads CLI models via Tauri and removes settings cleanly", async () => {
    mocks.invoke.mockImplementation(async (command, input) => {
      if (command === "get_ai_settings") return vault;
      if (command === "save_ai_settings") vault = input!.settings;
      if (command === "delete_ai_settings") vault = null;
      if (command === "ai_cli_models") return [{ id: "default", name: "Default" }];
      return null;
    });
    expect(await aiService.models("antigravity")).toEqual([{ id: "default", name: "Default" }]);
    expect(mocks.invoke).toHaveBeenCalledWith("ai_cli_models", { provider: "antigravity" });

    await aiService.save({ provider: "antigravity", model: "default" });
    expect((await aiService.settings()).configured).toBe(true);
    await aiService.remove();
    expect(vault).toBeNull();
    expect((await aiService.settings()).configured).toBe(false);
  });

  it("routes chat directly through Tauri CLI with native PDF payload", async () => {
    const invoke = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (command, input) => {
      if (command === "ai_cli_run") return '{"answer":"OK"}';
      return invoke(command, input);
    });
    await aiService.save({ provider: "antigravity", model: "default" });
    const reply = await aiService.chat(
      new File(["pdf"], "current.pdf"),
      "Question",
      [],
      new AbortController().signal,
    );
    expect(mocks.invoke).toHaveBeenCalledWith(
      "ai_cli_run",
      expect.objectContaining({
        provider: "antigravity",
        pdfBase64: btoa("pdf"),
      }),
    );
    expect(mocks.post).not.toHaveBeenCalled();
    expect(reply).toEqual({ answer: "OK", pages: [], artifact: null });
  });
});
