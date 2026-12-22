import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PdfAiAssistant, resetPdfAiChatSessions } from "./PdfAiAssistant";

const mocks = vi.hoisted(() => ({
  settings: vi.fn(),
  chat: vi.fn(),
  export: vi.fn(),
  scroll: vi.fn(),
  navigate: vi.fn(),
  download: vi.fn(),
  permissions: { canCopyContents: true },
}));
vi.mock("@editor/services/aiService", () => ({
  aiService: { settings: mocks.settings, chat: mocks.chat },
  aiError: (error: Error) => error.message,
}));
vi.mock("@editor/contexts/ViewerContext", () => ({
  useViewer: () => ({
    exportActions: { saveAsCopy: mocks.export },
    scrollActions: { scrollToPage: mocks.scroll },
    getDocumentPermissions: () => mocks.permissions,
  }),
}));
vi.mock("@editor/auth/UseSession", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    session: { access_token: "token" },
  }),
}));
vi.mock("react-router-dom", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@editor/services/downloadService", () => ({
  downloadFile: mocks.download,
}));
vi.mock("./PdfAiResultPreview", () => ({
  default: ({
    artifact,
    onClose,
  }: {
    artifact: { filename: string };
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="AI result preview">
      <span>{artifact.filename}</span>
      <button onClick={onClose}>Back to chat</button>
    </div>
  ),
}));
vi.mock("@editor/ui/Icon", () => ({ Icon: () => <span aria-hidden="true" /> }));

const file = new File(["pdf"], "current.pdf", { type: "application/pdf" });
function tree(version = "first", revision = 0) {
  return (
    <MantineProvider>
      <PdfAiAssistant file={file} version={version} revision={revision} />
    </MantineProvider>
  );
}
async function open() {
  fireEvent.click(
    screen.getByRole("button", { name: "Ask AI about this PDF" }),
  );
  await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
}
function ask(question = "Read page 2") {
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: question },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
}

describe("PDF assistant document scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPdfAiChatSessions();
    mocks.permissions.canCopyContents = true;
    Element.prototype.scrollIntoView = vi.fn();
    mocks.settings.mockResolvedValue({
      available: true,
      configured: true,
      provider: "antigravity",
      model: "model",
    });
    mocks.export.mockResolvedValue(new Uint8Array([37, 80, 68, 70]).buffer);
    mocks.chat.mockResolvedValue({
      answer: "See [Trang 2](#page-2).",
      pages: [2],
      artifact: null,
    });
  });

  it("exports the current PDF and navigates only to verified citations", async () => {
    render(tree());
    await open();
    ask();
    fireEvent.click(await screen.findByRole("button", { name: "Trang 2" }));
    expect(mocks.scroll).toHaveBeenCalledWith(2);
    expect(mocks.chat).toHaveBeenCalledWith(
      expect.objectContaining({ name: "current.pdf" }),
      "Read page 2",
      [],
      expect.any(AbortSignal),
    );
  });

  it("aborts a pending reply on file switch and starts the other file with empty history", async () => {
    let resolve!: (value: unknown) => void;
    mocks.chat.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const view = render(tree());
    await open();
    ask("First file question");
    await waitFor(() => expect(mocks.chat).toHaveBeenCalledTimes(1));
    const signal = mocks.chat.mock.calls[0][3] as AbortSignal;
    view.rerender(tree("second"));
    expect(signal.aborted).toBe(true);
    await act(async () =>
      resolve({
        answer: "PRIVATE FIRST FILE ANSWER",
        pages: [],
        artifact: null,
      }),
    );
    await open();
    expect(
      screen.queryByText("PRIVATE FIRST FILE ANSWER"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("First file question")).not.toBeInTheDocument();
    ask("Second file question");
    await waitFor(() => expect(mocks.chat).toHaveBeenCalledTimes(2));
    expect(mocks.chat.mock.calls[1][2]).toEqual([]);
  });

  it("resets chat after document edits and does not upload restricted text", async () => {
    const view = render(tree());
    await open();
    ask();
    await screen.findByRole("button", { name: "Trang 2" });
    view.rerender(tree("first", 1));
    await open();
    expect(
      screen.queryByRole("button", { name: "Trang 2" }),
    ).not.toBeInTheDocument();
    mocks.permissions.canCopyContents = false;
    ask("Restricted question");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "does not allow copying",
    );
    expect(mocks.chat).toHaveBeenCalledTimes(1);
  });

  it("keeps a failed question available for retry", async () => {
    mocks.chat.mockRejectedValueOnce(new Error("Quota exceeded"));
    render(tree());
    await open();
    ask("Please summarize");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Quota exceeded",
    );
    expect(screen.getByRole("textbox")).toHaveValue("Please summarize");
  });

  it("opens the result preview automatically, retains chat and never downloads directly", async () => {
    mocks.chat.mockResolvedValueOnce({
      answer: "Split complete",
      pages: [],
      artifact: {
        filename: "split.zip",
        mediaType: "application/zip",
        base64: "UEs=",
      },
    });
    render(tree());
    await open();
    ask("Split after page 5");
    expect(
      await screen.findByRole("dialog", { name: "AI result preview" }),
    ).toHaveTextContent("split.zip");
    expect(mocks.download).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
    expect(
      screen.queryByRole("dialog", { name: "AI result preview" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Split complete")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Preview results" }));
    expect(
      await screen.findByRole("dialog", { name: "AI result preview" }),
    ).toHaveTextContent("split.zip");
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("preserves chat history across unmount and remount for the same document version and revision", async () => {
    const view = render(tree("first", 0));
    await open();
    ask("Summarize this PDF");
    await screen.findByRole("button", { name: "Trang 2" });
    view.unmount();

    render(tree("first", 0));
    await open();
    expect(screen.getByText("Summarize this PDF")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang 2" })).toBeInTheDocument();
  });

  it("applies in-place AI PDF edits directly without opening preview, keeps chat open/intact on immediate version switch, and supports undo", async () => {
    const undo = vi.fn().mockResolvedValue(undefined);
    let rerenderWithVersion!: (v: string) => void;
    const onApplyPdfEdit = vi.fn(
      async (
        _blob: Blob,
        onBeforeSwitch?: (h: {
          newVersion: string;
          undo: () => Promise<void>;
        }) => void,
      ) => {
        const handle = { newVersion: "second", undo };
        onBeforeSwitch?.(handle);
        // Simulate Viewer switching version synchronously BEFORE onApplyPdfEdit resolves
        rerenderWithVersion("second");
        return handle;
      },
    );
    mocks.chat.mockResolvedValueOnce({
      answer: "Đã xoay toàn bộ trang PDF 90° và áp dụng trực tiếp vào tài liệu.",
      pages: [],
      artifact: {
        filename: "current-rotated.pdf",
        mediaType: "application/pdf",
        base64: "JVBERi0=",
        mode: "in-place",
      },
    });
    const renderVersion = (v: string) => (
      <MantineProvider>
        <PdfAiAssistant
          file={file}
          version={v}
          revision={0}
          onApplyPdfEdit={onApplyPdfEdit}
        />
      </MantineProvider>
    );
    const view = render(renderVersion("first"));
    rerenderWithVersion = (v: string) => view.rerender(renderVersion(v));

    await open();
    ask("Xoay 90 độ");
    await waitFor(() => expect(onApplyPdfEdit).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole("dialog", { name: "AI result preview" }),
    ).not.toBeInTheDocument();

    // Chat drawer must remain open with full message history and Undo button
    expect(await screen.findByText("Xoay 90 độ")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Đã xoay toàn bộ trang PDF 90° và áp dụng trực tiếp vào tài liệu.",
      ),
    ).toBeInTheDocument();
    const undoBtn = screen.getByRole("button", { name: "Hoàn tác" });
    fireEvent.click(undoBtn);
    await waitFor(() => expect(undo).toHaveBeenCalledTimes(1));
  });
});
