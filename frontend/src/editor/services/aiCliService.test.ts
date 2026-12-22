import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), post: vi.fn(), desktop: true }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke, isTauri: () => mocks.desktop }));
vi.mock("./apiClient", () => ({ default: { post: mocks.post } }));
import { aiCliService, parseCliReply } from "./aiCliService";

beforeEach(() => { vi.resetAllMocks(); mocks.desktop = true; });

it("accepts only PDF tool calls or a final answer", () => {
  expect(parseCliReply('```json\n{"answer":"Đã đọc"}\n```')).toEqual({ answer: "Đã đọc" });
  expect(parseCliReply('Đây là kết quả:\n```json\n{"answer":"OK"}\n```')).toEqual({ answer: "OK" });
  expect(() => parseCliReply('{"calls":[{"name":"shell","arguments":{"command":"rm"}}]}')).toThrow();
  expect(() => parseCliReply('{"answer":"OK","calls":[]}')).toThrow();
  expect(() => parseCliReply("not json")).toThrow();
});

it("runs inference locally against the live PDF via base64 without backend text extraction", async () => {
  mocks.invoke.mockResolvedValueOnce('{"answer":"Nội dung [Trang 2](#page-2)"}');
  const file = new File(["pdf"], "current.pdf", { type: "application/pdf" });
  const reply = await aiCliService.chat("antigravity", "default", file, "Đọc trang 2", [], new AbortController().signal);
  expect(reply.pages).toEqual([2]);
  expect(reply.answer).toContain("Trang 2");
  expect(mocks.invoke).toHaveBeenCalledWith(
    "ai_cli_run",
    expect.objectContaining({
      provider: "antigravity",
      pdfBase64: btoa("pdf"),
      prompt: expect.stringContaining("Đọc trang 2"),
    }),
  );
  expect(mocks.post).not.toHaveBeenCalled();
});

it("delivers a split artifact without another inference call", async () => {
  const artifact = { filename: "split.zip", mediaType: "application/zip", base64: "zip" };
  mocks.post.mockResolvedValueOnce({ data: { prompt: "", pages: [], result: { answer: "Đã tách", pages: [], artifact } } });
  mocks.invoke.mockResolvedValue('{"calls":[{"name":"splitPdfAfterPage","arguments":{"page":5}}]}');
  const reply = await aiCliService.chat("antigravity", "default", new File(["pdf"], "a.pdf"), "Tách sau trang 5", [], new AbortController().signal);
  expect(reply.artifact).toEqual(artifact);
  expect(mocks.invoke).toHaveBeenCalledTimes(1);
});

it("cancels a running native process and discards a late answer", async () => {
  const abort = new AbortController();
  mocks.invoke.mockImplementation(async command => {
    if (command === "ai_cli_run") { abort.abort(); return '{"answer":"late"}'; }
  });
  await expect(aiCliService.chat("antigravity", "default", new File(["pdf"], "a.pdf"), "Read", [], abort.signal)).rejects.toThrow();
  expect(mocks.invoke).toHaveBeenCalledWith("ai_cli_cancel", { id: expect.any(String) });
});

it("executes PDF edit tool calls from CLI and returns the preview artifact", async () => {
  mocks.post.mockResolvedValueOnce({ data: new Blob(["%PDF-1.7"], { type: "application/pdf" }) });
  mocks.invoke.mockResolvedValueOnce('{"calls":[{"name":"rotatePdf","arguments":{"angle":90}}]}');
  const reply = await aiCliService.chat("antigravity", "default", new File(["pdf"], "a.pdf"), "Xoay 90 độ", [], new AbortController().signal);
  expect(reply.artifact?.filename).toBe("a-rotated.pdf");
  expect(reply.artifact?.mediaType).toBe("application/pdf");
  expect(mocks.post).toHaveBeenCalledTimes(1);
});

it("executes chained PDF edit tool calls sequentially", async () => {
  mocks.post
    .mockResolvedValueOnce({ data: new Blob(["%PDF-unlocked"], { type: "application/pdf" }) })
    .mockResolvedValueOnce({ data: new Blob(["%PDF-protected"], { type: "application/pdf" }) });
  mocks.invoke.mockResolvedValueOnce(
    '{"calls":[{"name":"removePassword","arguments":{"password":"old"}},{"name":"addPassword","arguments":{"password":"new"}}]}',
  );
  const reply = await aiCliService.chat(
    "antigravity",
    "default",
    new File(["pdf"], "a.pdf", { type: "application/pdf" }),
    "Đổi mật khẩu từ old sang new",
    [],
    new AbortController().signal,
  );
  expect(mocks.post).toHaveBeenCalledTimes(2);
  const secondForm = mocks.post.mock.calls[1][1] as FormData;
  expect(secondForm.get("fileInput")).toMatchObject({ name: "a-unlocked.pdf" });
  expect(reply.artifact?.filename).toBe("a-unlocked-protected.pdf");
  expect(reply.answer).toContain("gỡ mật khẩu");
  expect(reply.answer).toContain("đặt mật khẩu");
});

it("rejects CLI use in a browser preview", async () => {
  mocks.desktop = false;
  await expect(aiCliService.login("antigravity")).rejects.toThrow("desktop");
  expect(mocks.invoke).not.toHaveBeenCalled();
});
