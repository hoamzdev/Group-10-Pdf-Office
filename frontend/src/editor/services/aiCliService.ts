import { invoke, isTauri } from "@tauri-apps/api/core";
import apiClient from "./apiClient";
import type { AiReply, AiTurn } from "./aiService";
import {
  AI_EDIT_TOOLS_PROMPT,
  EDIT_TOOL_NAMES,
  executeEditTool,
  isEditToolName,
} from "./aiEditTools";

export type CliProvider = "antigravity";
export interface CliLoginStatus { active: boolean; success: boolean; output: string; authUrl: string | null }
export interface CliCheckResult { account: string | null; detail: string }
export interface CliModelOption { id: string; name: string }
export const isCliProvider = (value: string): value is CliProvider => value === "antigravity";

function desktop() {
  if (!isTauri()) throw new Error("Kết nối CLI chỉ có trong ứng dụng desktop. Hãy mở bản cài trên máy.");
}

interface PdfCall { name: string; arguments: Record<string, unknown> }
interface CliContext { prompt: string; pages: number[]; result: AiReply | null }

function extractJsonCandidate(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/i);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

export function parseCliReply(raw: string): { answer?: string; calls?: PdfCall[] } {
  const text = extractJsonCandidate(raw);
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("CLI không trả đúng định dạng trả lời PDF. Hãy thử lại."); }
  if (!value || typeof value !== "object") throw new Error("Phản hồi CLI không hợp lệ.");
  const reply = value as { answer?: unknown; calls?: unknown };
  if (typeof reply.answer === "string" && reply.answer.trim() && reply.answer.length <= 40000 && reply.calls === undefined)
    return { answer: reply.answer };
  const names: readonly string[] = [
    "getDocumentInfo",
    "readPages",
    "searchDocument",
    "splitPdfAfterPage",
    ...EDIT_TOOL_NAMES,
  ];
  if (reply.answer === undefined && Array.isArray(reply.calls) && reply.calls.length > 0 && reply.calls.length <= 4
    && reply.calls.every((call: unknown) => {
      if (!call || typeof call !== "object") return false;
      const c = call as PdfCall;
      return names.includes(c.name) && c.arguments && typeof c.arguments === "object" && !Array.isArray(c.arguments);
    })) return { calls: reply.calls as PdfCall[] };
  throw new Error("Tính năng này nằm ngoài phạm vi cho phép.");
}

function artifactToFile(artifact: { filename: string; mediaType: string; base64: string }): File {
  const binary = atob(artifact.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], artifact.filename, { type: artifact.mediaType || "application/pdf" });
}

export const aiCliService = {
  async login(provider: CliProvider) { desktop(); await invoke("ai_cli_login_start", { provider }); },
  status() { desktop(); return invoke<CliLoginStatus>("ai_cli_login_status"); },
  async input(code: string) { desktop(); await invoke("ai_cli_login_input", { code: code.trim() }); },
  async cancelLogin() { desktop(); await invoke("ai_cli_login_cancel"); },
  check(provider: CliProvider) { desktop(); return invoke<CliCheckResult>("ai_cli_check", { provider }); },
  models(provider: CliProvider) { desktop(); return invoke<CliModelOption[]>("ai_cli_models", { provider }); },
  async test(provider: CliProvider, model: string, effort?: string) {
    desktop();
    await this.check(provider);
    const result = await invoke<string>("ai_cli_run", {
      provider, model, effort, id: crypto.randomUUID(), prompt: "Reply with exactly: hello",
    });
    if (!result.trim().toLowerCase().includes("hello")) {
      throw new Error(`CLI chưa trả lời kiểm tra thành công: ${result.trim().slice(0, 120)}`);
    }
  },
  async chatSelection(
    provider: CliProvider,
    model: string,
    snippet: string,
    message: string,
    history: AiTurn[],
    signal: AbortSignal,
    effort?: string,
  ): Promise<AiReply> {
    desktop();
    const recent = history
      .slice(-6)
      .map((turn) => `${turn.role === "user" ? "Người dùng" : "Trợ lý"}: ${turn.content.slice(0, 4000)}`)
      .join("\n\n");
    const prompt = [
      "Bạn là trợ lý phân tích PDF. Chỉ trả lời dựa trên trích đoạn người dùng đã bôi đen dưới đây bằng tiếng Việt ngắn gọn, rõ ràng. Không bịa thêm nội dung ngoài trích đoạn nếu không được hỏi kiến thức nền.",
      `Trích đoạn:\n"""\n${snippet}\n"""`,
      recent ? `Lịch sử gần đây:\n${recent}` : "",
      `Câu hỏi: ${message}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const id = crypto.randomUUID();
    const cancel = () => { void invoke("ai_cli_cancel", { id }).catch(() => {}); };
    signal.addEventListener("abort", cancel, { once: true });
    let answer: string;
    try {
      signal.throwIfAborted();
      answer = await invoke<string>("ai_cli_run", { provider, model, effort, prompt, id });
    } finally {
      signal.removeEventListener("abort", cancel);
    }
    signal.throwIfAborted();
    return { answer: answer.trim(), pages: [], artifact: null };
  },
  async chat(provider: CliProvider, model: string, file: File, message: string, history: AiTurn[], signal: AbortSignal, effort?: string): Promise<AiReply> {
    desktop();
    signal.throwIfAborted();
    const pdfBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const comma = result.indexOf(",");
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error("Không đọc được file PDF để gửi AI."));
      reader.readAsDataURL(file);
    });
    signal.throwIfAborted();
    const recent = history
      .slice(-12)
      .map((turn) => `${turn.role === "user" ? "Người dùng" : "Trợ lý"}: ${turn.content.slice(0, 6000)}`)
      .join("\n\n");
    const fullPrompt = [
      "Bạn là trợ lý phân tích và xử lý PDF bằng tiếng Việt. Trả lời rõ ràng, ngắn gọn, chính xác dựa trên tài liệu PDF đã cấp. Nếu có trích dẫn trang, dùng dạng [Trang N](#page-N).",
      `Nếu chỉ trả lời câu hỏi, hãy trả đúng JSON: {"answer":"<câu trả lời markdown>"}`,
      AI_EDIT_TOOLS_PROMPT,
      recent ? `Lịch sử trò chuyện gần đây:\n${recent}` : "",
      `Câu hỏi của người dùng: ${message}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const id = crypto.randomUUID();
    const cancel = () => { void invoke("ai_cli_cancel", { id }).catch(() => {}); };
    signal.addEventListener("abort", cancel, { once: true });
    let raw: string;
    try {
      signal.throwIfAborted();
      raw = await invoke<string>("ai_cli_run", { provider, model, effort, prompt: fullPrompt, pdfBase64, id });
    } finally {
      signal.removeEventListener("abort", cancel);
    }
    signal.throwIfAborted();
    const reply = parseCliReply(raw);
    if (reply.answer) {
      const pageMatches = [...reply.answer.matchAll(/#page-(\d+)/g)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && n > 0);
      const pages = [...new Set(pageMatches)].sort((a, b) => a - b);
      return { answer: reply.answer, pages, artifact: null };
    }
    const calls = reply.calls ?? [];
    if (calls.length === 0) throw new Error("Không nhận được câu trả lời hợp lệ từ CLI.");
    let currentFile = file;
    let lastReply: AiReply | null = null;
    const summaries: string[] = [];
    for (let i = 0; i < calls.length; i++) {
      signal.throwIfAborted();
      const call = calls[i];
      if (isEditToolName(call.name)) {
        lastReply = await executeEditTool(call.name, call.arguments, currentFile, [], signal);
      } else if (call.name === "splitPdfAfterPage") {
        const final = new FormData();
        final.append("file", currentFile, currentFile.name);
        final.append("request", JSON.stringify({ message, history: history.slice(-12), calls: [call] }));
        lastReply = (await apiClient.post<CliContext>("/api/v1/ai/cli/context", final, {
          suppressErrorToast: true, signal, timeout: 60000,
        })).data.result!;
      } else {
        continue;
      }
      if (lastReply?.answer) summaries.push(lastReply.answer);
      const hasMore = i < calls.length - 1;
      if (hasMore && lastReply?.artifact) {
        const isPdfArtifact =
          lastReply.artifact.mediaType === "application/pdf" ||
          lastReply.artifact.filename.toLowerCase().endsWith(".pdf");
        if (!isPdfArtifact) break;
        currentFile = artifactToFile(lastReply.artifact);
      }
    }
    if (!lastReply) throw new Error("Không nhận được câu trả lời hợp lệ từ CLI.");
    return {
      answer: summaries.join("\n\n") || lastReply.answer,
      pages: lastReply.pages,
      artifact: lastReply.artifact,
    };
  },
};
