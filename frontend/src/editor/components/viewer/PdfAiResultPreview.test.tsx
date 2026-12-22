import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PdfAiResultPreview from "./PdfAiResultPreview";

const mocks = vi.hoisted(() => ({
  prepare: vi.fn(),
  download: vi.fn(),
  close: vi.fn(),
  viewer: vi.fn(),
  post: vi.fn(),
}));
vi.mock("@editor/services/aiResultService", () => ({
  prepareAiResult: mocks.prepare,
}));
vi.mock("@editor/services/apiClient", () => ({
  default: { post: mocks.post },
}));
vi.mock("@editor/services/aiService", () => ({
  aiError: (error: Error) => error.message,
}));
vi.mock("@editor/services/downloadService", () => ({
  downloadFile: mocks.download,
}));
vi.mock("@editor/contexts/ViewerContext", () => ({
  ViewerProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="isolated-result-viewer">{children}</div>
  ),
  useViewer: () => ({ pdfRenderMode: "normal" }),
}));
vi.mock("@editor/components/viewer/LocalEmbedPDF", () => ({
  LocalEmbedPDF: (props: {
    file: File;
    enableAnnotations: boolean;
    showAskAi?: boolean;
    onDocumentReady: () => void;
  }) => {
    mocks.viewer(props);
    return (
      <button onClick={props.onDocumentReady}>Loaded {props.file.name}</button>
    );
  },
}));
vi.mock("@editor/components/viewer/PdfViewerToolbar", () => ({
  PdfViewerToolbar: () => <span>PDF navigation and zoom</span>,
}));
vi.mock("@editor/components/viewer/nonpdf/ImageViewer", () => ({
  ImageViewer: ({ fileName }: { fileName: string }) => (
    <div data-testid="image-preview">Image {fileName}</div>
  ),
}));
vi.mock("@editor/components/viewer/nonpdf/TextViewer", () => ({
  TextViewer: ({ file, isMarkdown }: { file: File; isMarkdown: boolean }) => (
    <div data-testid="text-preview">
      {isMarkdown ? "Markdown" : "Text"} {file.name}
    </div>
  ),
}));
vi.mock("@editor/components/viewer/nonpdf/CsvViewer", () => ({
  CsvViewer: ({ file }: { file: File }) => (
    <div data-testid="csv-preview">CSV {file.name}</div>
  ),
}));
vi.mock("@editor/components/viewer/nonpdf/JsonViewer", () => ({
  JsonViewer: ({ file }: { file: File }) => (
    <div data-testid="json-preview">JSON {file.name}</div>
  ),
}));
vi.mock("@editor/components/viewer/nonpdf/HtmlViewer", () => ({
  HtmlViewer: ({ file }: { file: File }) => (
    <div data-testid="html-preview">HTML {file.name}</div>
  ),
}));
vi.mock("@editor/ui/Icon", () => ({ Icon: () => <span aria-hidden="true" /> }));

const files = [
  new File(["%PDF-1.7"], "part-1.pdf", { type: "application/pdf" }),
  new File(["%PDF-1.7"], "part-2.pdf", { type: "application/pdf" }),
];
const archive = new File(["zip"], "split.zip", { type: "application/zip" });
const artifact = {
  filename: "split.zip",
  mediaType: "application/zip",
  base64: "UEs=",
};
function preview() {
  return render(
    <MantineProvider>
      <PdfAiResultPreview artifact={artifact} onClose={mocks.close} />
    </MantineProvider>,
  );
}

describe("AI output preview before download", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    mocks.prepare.mockResolvedValue({ files, archive });
    mocks.download.mockResolvedValue({});
    mocks.post.mockResolvedValue({
      data: new Blob(["%PDF-1.7 preview"], { type: "application/pdf" }),
    });
  });

  it("shows a read-only PDF with isolated controls and waits for the user to download", async () => {
    preview();
    const loaded = await screen.findByRole("button", {
      name: "Loaded part-1.pdf",
    });
    expect(screen.getByTestId("isolated-result-viewer")).toContainElement(
      loaded,
    );
    expect(mocks.viewer.mock.calls.at(-1)?.[0].enableAnnotations).toBe(false);
    expect(mocks.viewer.mock.calls.at(-1)?.[0].showAskAi).toBe(false);
    const download = screen.getByRole("button", { name: "Download this PDF" });
    expect(download).toBeDisabled();
    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.viewer.mock.calls.at(-1)?.[0].showAskAi).toBe(false);
    fireEvent.click(loaded);
    expect(screen.getByText("PDF navigation and zoom")).toBeInTheDocument();
    fireEvent.click(download);
    await waitFor(() =>
      expect(mocks.download).toHaveBeenCalledWith({
        data: files[0],
        filename: "part-1.pdf",
      }),
    );
  });

  it("switches between output PDFs and downloads the selected file or the archive", async () => {
    preview();
    await screen.findByRole("button", { name: "Loaded part-1.pdf" });
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox", { name: "Result file" }));
    
    await user.click(await screen.findByText("part-2.pdf"));
    const loaded = await screen.findByRole("button", {
      name: "Loaded part-2.pdf",
    });
    expect(
      screen.getByRole("button", { name: "Download this PDF" }),
    ).toBeDisabled();
    fireEvent.click(loaded);
    fireEvent.click(screen.getByRole("button", { name: "Download this PDF" }));
    await waitFor(() =>
      expect(mocks.download).toHaveBeenCalledWith({
        data: files[1],
        filename: "part-2.pdf",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Download all (.zip)" }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Download all (.zip)" }),
    );
    await waitFor(() =>
      expect(mocks.download).toHaveBeenCalledWith({
        data: archive,
        filename: "split.zip",
      }),
    );
  });

  it("returns to the conversation without saving anything", async () => {
    preview();
    await screen.findByRole("button", { name: "Loaded part-1.pdf" });
    fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("shows preparation errors without exposing download buttons and allows retry", async () => {
    mocks.prepare.mockRejectedValueOnce(new Error("Could not open output"));
    preview();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not open output",
    );
    expect(
      screen.queryByRole("button", { name: "Download this PDF" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try preview again" }));
    expect(
      await screen.findByRole("button", { name: "Loaded part-1.pdf" }),
    ).toBeInTheDocument();
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("previews converted image archives with ImageViewer and enables download immediately", async () => {
    const img1 = new File(["png"], "page-1.png", { type: "image/png" });
    const imgZip = new File(["zip"], "doc.zip", { type: "application/zip" });
    mocks.prepare.mockResolvedValueOnce({ files: [img1], archive: imgZip });
    preview();
    expect(await screen.findByTestId("image-preview")).toHaveTextContent(
      "Image page-1.png",
    );
    expect(
      screen.getByRole("button", { name: "Download this file" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Download all (.zip)" }),
    ).toBeEnabled();
  });

  it("previews converted text/xml/markdown files and enables download", async () => {
    const xml = new File(["<root />"], "doc.xml", { type: "application/xml" });
    mocks.prepare.mockResolvedValueOnce({ files: [xml], archive: null });
    preview();
    expect(await screen.findByTestId("text-preview")).toHaveTextContent(
      "Text doc.xml",
    );
    expect(
      screen.getByRole("button", { name: "Download this file" }),
    ).toBeEnabled();
  });

  it("converts Office formats (.docx/.xlsx/.pptx/.rtf) via backend for preview while downloading the original file", async () => {
    const docx = new File(["PK\x03\x04docx"], "report.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    mocks.prepare.mockResolvedValueOnce({ files: [docx], archive: null });
    preview();
    const loaded = await screen.findByRole("button", {
      name: "Loaded report-preview.pdf",
    });
    expect(mocks.post).toHaveBeenCalledWith(
      "/api/v1/convert/file/pdf",
      expect.any(FormData),
      expect.objectContaining({ responseType: "blob" }),
    );
    expect(mocks.viewer.mock.calls.at(-1)?.[0].showAskAi).toBe(false);
    fireEvent.click(loaded);
    expect(screen.getByText("PDF navigation and zoom")).toBeInTheDocument();
    const download = screen.getByRole("button", { name: "Download this file" });
    expect(download).toBeEnabled();
    fireEvent.click(download);
    await waitFor(() =>
      expect(mocks.download).toHaveBeenCalledWith({
        data: docx,
        filename: "report.docx",
      }),
    );
  });

  it("keeps original file downloadable and offers retry if Office preview conversion fails", async () => {
    const pptx = new File(["PK\x03\x04pptx"], "deck.pptx", {
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    mocks.prepare.mockResolvedValueOnce({ files: [pptx], archive: null });
    mocks.post.mockRejectedValueOnce(new Error("LibreOffice unavailable"));
    preview();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "LibreOffice unavailable",
    );
    const download = screen.getByRole("button", { name: "Download this file" });
    expect(download).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Try preview again" }));
    expect(
      await screen.findByRole("button", {
        name: "Loaded deck-preview.pdf",
      }),
    ).toBeInTheDocument();
  });

  it("reports non-PDF responses from the Office preview endpoint instead of mounting an invalid PDF viewer", async () => {
    const docx = new File(["PK\x03\x04docx"], "broken.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    mocks.prepare.mockResolvedValueOnce({ files: [docx], archive: null });
    mocks.post.mockResolvedValueOnce({
      data: new Blob(['{"error":"bad"}'], { type: "application/json" }),
    });
    preview();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /non-PDF data/,
    );
    expect(
      screen.getByRole("button", { name: "Download this file" }),
    ).toBeEnabled();
  });

  it("shows fallback card and keeps download enabled for unknown non-previewable formats", async () => {
    const bin = new File(["raw"], "data.bin", {
      type: "application/octet-stream",
    });
    mocks.prepare.mockResolvedValueOnce({ files: [bin], archive: null });
    preview();
    expect(
      await screen.findByText(/In-app preview is not available for \.bin/),
    ).toBeInTheDocument();
    const download = screen.getByRole("button", { name: "Download this file" });
    expect(download).toBeEnabled();
    fireEvent.click(download);
    await waitFor(() =>
      expect(mocks.download).toHaveBeenCalledWith({
        data: bin,
        filename: "data.bin",
      }),
    );
  });
});
