import { render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { AiSettingsCard } from "./AiSettingsCard";
import { aiService } from "@editor/services/aiService";

vi.mock("@editor/services/aiService", () => ({
  aiError: (error: Error) => error.message,
  aiService: { settings: vi.fn(), models: vi.fn(), save: vi.fn(), test: vi.fn(), remove: vi.fn() },
}));

beforeEach(() => {
  vi.resetAllMocks();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.mocked(aiService.settings).mockResolvedValue({
    configured: false,
    available: true,
    provider: "antigravity",
    model: "",
  });
});

it("offers only Google account provider without API key inputs", async () => {
  render(<MantineProvider><AiSettingsCard /></MantineProvider>);
  const providerSelect = await screen.findByRole("textbox", { name: "Provider" });
  await waitFor(() => expect(providerSelect).not.toBeDisabled());
  expect(screen.queryByLabelText("API key")).not.toBeInTheDocument();

  const user = userEvent.setup();
  await user.click(providerSelect);
  expect(await screen.findByText("Google · Đăng nhập tài khoản")).toBeInTheDocument();
  expect(screen.queryByText("ChatGPT · Đăng nhập tài khoản")).not.toBeInTheDocument();
  expect(screen.queryByText("OpenAI")).not.toBeInTheDocument();
  expect(screen.queryByText("Google Gemini")).not.toBeInTheDocument();
  expect(screen.queryByText("DeepSeek")).not.toBeInTheDocument();
});
