import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ login: vi.fn(), status: vi.fn(), input: vi.fn(), cancel: vi.fn(), save: vi.fn(), invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: mocks.invoke }));
vi.mock("@editor/services/aiCliService", () => ({ aiCliService: {
  login: mocks.login, status: mocks.status, input: mocks.input, cancelLogin: mocks.cancel,
} }));
vi.mock("@editor/services/aiService", () => ({ aiError: (error: Error) => error.message, aiService: { save: mocks.save } }));
import { AiCliSettings } from "./AiCliSettings";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.cancel.mockResolvedValue(undefined);
  mocks.login.mockResolvedValue(undefined);
  mocks.input.mockResolvedValue(undefined);
  mocks.invoke.mockResolvedValue(undefined);
  mocks.status.mockResolvedValue({ active: true, success: false, output: "Enter the authorization code:", authUrl: "https://accounts.google.com/oauth" });
});

it("opens Google login, submits the pasted code, and clears the secret input", async () => {
  render(<MantineProvider><AiCliSettings provider="antigravity" settings={null} onSaved={vi.fn()} /></MantineProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Kết nối Google" }));
  await screen.findByRole("button", { name: "Mở trang đăng nhập" });
  expect(mocks.login).toHaveBeenCalledWith("antigravity");
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("ai_cli_open_login"));
  const code = screen.getByLabelText("Mã xác thực từ Google");
  fireEvent.change(code, { target: { value: "4/private-code" } });
  fireEvent.click(screen.getByRole("button", { name: "Gửi mã" }));
  await waitFor(() => expect(mocks.input).toHaveBeenCalledWith("4/private-code"));
  await waitFor(() => expect(code).toHaveValue(""));
  expect(screen.queryByRole("button", { name: /Lưu kết nối/ })).toBeNull();
  expect(screen.queryByText(/Cần cài/)).toBeNull();
});

it("automatically saves the account when authentication succeeds", async () => {
  const onSaved = vi.fn();
  const saved = { configured: true, available: true, provider: "antigravity", model: "default" };
  mocks.save.mockResolvedValue(saved);
  mocks.status.mockResolvedValue({ active: false, success: true, output: "Signed in", authUrl: null });
  render(<MantineProvider><AiCliSettings provider="antigravity" settings={null} onSaved={onSaved} /></MantineProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Kết nối Google" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ provider: "antigravity", model: "default", apiKey: "" }));
  expect(onSaved).toHaveBeenCalledWith(saved);
  await screen.findByText(/Đã kết nối. Bạn có thể mở PDF/);
});
