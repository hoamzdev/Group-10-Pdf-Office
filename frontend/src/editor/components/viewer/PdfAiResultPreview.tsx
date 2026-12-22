import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Center,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { LocalEmbedPDF } from "@editor/components/viewer/LocalEmbedPDF";
import { PdfViewerToolbar } from "@editor/components/viewer/PdfViewerToolbar";
import { ImageViewer } from "@editor/components/viewer/nonpdf/ImageViewer";
import { CsvViewer } from "@editor/components/viewer/nonpdf/CsvViewer";
import { JsonViewer } from "@editor/components/viewer/nonpdf/JsonViewer";
import { TextViewer } from "@editor/components/viewer/nonpdf/TextViewer";
import { HtmlViewer } from "@editor/components/viewer/nonpdf/HtmlViewer";
import { ViewerProvider, useViewer } from "@editor/contexts/ViewerContext";
import { Button } from "@editor/ui/Button";
import { Icon } from "@editor/ui/Icon";
import { aiError, type AiArtifact } from "@editor/services/aiService";
import { prepareAiResult } from "@editor/services/aiResultService";
import apiClient from "@editor/services/apiClient";
import { downloadFile } from "@editor/services/downloadService";
import {
  detectFileExtension,
  detectNonPdfFileType,
  formatFileSize,
  isPdfFile,
} from "@editor/utils/fileUtils";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";
import { Z_INDEX_OVER_FULLSCREEN_SURFACE } from "@editor/styles/zIndex";
import "./PdfAiResultPreview.css";

const OFFICE_PREVIEW_EXTENSIONS = new Set([
  "doc",
  "docx",
  "odt",
  "rtf",
  "xls",
  "xlsx",
  "ods",
  "ppt",
  "pptx",
  "odp",
]);

const officePreviewCache = new WeakMap<File, File>();

async function readBlobBytes(blob: Blob): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof blob.arrayBuffer === "function") {
    const buffer = await blob.arrayBuffer();
    return new Uint8Array(buffer);
  }
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read preview blob."));
    reader.readAsArrayBuffer(blob);
  });
  return new Uint8Array(buffer);
}

interface Props {
  artifact: AiArtifact;
  onClose: () => void;
}

export default function PdfAiResultPreview({ artifact, onClose }: Props) {
  const { t } = useTranslation();
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof prepareAiResult>
  > | null>(null);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setIndex(0);
    setError("");
    void prepareAiResult(artifact)
      .then((value) => {
        if (!cancelled) setResult(value);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(aiError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [artifact, attempt]);

  return (
    <Modal
      opened
      onClose={onClose}
      size="96vw"
      yOffset="2dvh"
      padding={0}
      zIndex={Z_INDEX_OVER_FULLSCREEN_SURFACE}
      closeOnClickOutside={false}
      title={
        <div className="pdf-ai-result-heading">
          <Icon name="file-text" size={22} />
          <div>
            <strong>{t("ai.preview.title", "Preview AI results")}</strong>
            <small>
              {t(
                "ai.preview.subtitle",
                "Review the output, then download when you're happy with it.",
              )}
            </small>
          </div>
        </div>
      }
      classNames={{
        content: "pdf-ai-result-modal",
        body: "pdf-ai-result-body",
        header: "pdf-ai-result-header",
      }}
    >
      {error ? (
        <div className="pdf-ai-result-error">
          <Alert color="red" role="alert">
            {error}
          </Alert>
          <Button
            variant="secondary"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t("ai.preview.retry", "Try preview again")}
          </Button>
        </div>
      ) : !result ? (
        <Center className="pdf-ai-result-loading">
          <Loader size="sm" />
          <Text size="sm">
            {t("ai.preview.preparing", "Preparing preview…")}
          </Text>
        </Center>
      ) : (
        <>
          <div className="pdf-ai-result-picker">
            <Select
              className={privateContentClassName}
              label={t("ai.preview.file", "Result file")}
              aria-label={t("ai.preview.file", "Result file")}
              value={String(index)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: false }}
              data={result.files.map((file, i) => ({
                value: String(i),
                label: file.name,
              }))}
              onChange={(value) => {
                if (value !== null) setIndex(Number(value));
              }}
            />
            <Text size="xs" c="dimmed">
              {t(
                "ai.preview.fileCount",
                "{{count}} result files · original kept unchanged",
                { count: result.files.length },
              )}
            </Text>
          </div>
          {/* Separate bridge state keeps preview navigation/export away from the source PDF. */}
          <ViewerProvider key={index}>
            <ResultDocument
              file={result.files[index]}
              archive={result.archive}
              onClose={onClose}
            />
          </ViewerProvider>
        </>
      )}
    </Modal>
  );
}

function ResultDocument({
  file,
  archive,
  onClose,
}: {
  file: File;
  archive: File | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { pdfRenderMode } = useViewer();
  const ext = useMemo(() => detectFileExtension(file.name), [file.name]);
  const isPdf = useMemo(() => isPdfFile(file), [file]);
  const isOffice = useMemo(
    () => !isPdf && OFFICE_PREVIEW_EXTENSIONS.has(ext),
    [isPdf, ext],
  );
  const nonPdfType = useMemo(() => {
    if (isPdf || isOffice) return null;
    if (ext === "xml" || file.type === "application/xml" || file.type === "text/xml") {
      return "text" as const;
    }
    return detectNonPdfFileType(file);
  }, [file, isPdf, isOffice, ext]);
  const [ready, setReady] = useState(!isPdf);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleReady = useCallback(() => {
    setReady(true);
    setError("");
  }, []);

  const handleLoadFailed = useCallback(() => {
    setReady(false);
    setError(
      t(
        "ai.preview.loadFailed",
        "Could not display this PDF. Try reopening the preview.",
      ),
    );
  }, [t]);

  async function save(target: File) {
    setSaving(true);
    setError("");
    try {
      await downloadFile({ data: target, filename: target.name });
    } catch (err) {
      setError(aiError(err));
    } finally {
      setSaving(false);
    }
  }

  const archiveExt = archive ? detectFileExtension(archive.name) : "";
  const downloadAllLabel =
    archiveExt === "cbz"
      ? t("ai.preview.downloadAllCbz", "Download all (.cbz)")
      : t("ai.preview.downloadAll", "Download all (.zip)");
  const downloadFileLabel = isPdf
    ? t("ai.preview.downloadFile", "Download this PDF")
    : t("ai.preview.downloadThisFile", "Download this file");

  const renderPreview = () => {
    if (isPdf) {
      return (
        <>
          <LocalEmbedPDF
            file={file}
            fileName={file.name}
            enableAnnotations={false}
            showAskAi={false}
            pdfRenderMode={pdfRenderMode}
            onDocumentReady={handleReady}
            onDocumentLoadFailed={handleLoadFailed}
          />
          {ready && (
            <div className="pdf-ai-result-toolbar">
              <PdfViewerToolbar />
            </div>
          )}
        </>
      );
    }
    if (isOffice) {
      return <OfficePdfPreview file={file} ext={ext} pdfRenderMode={pdfRenderMode} />;
    }
    switch (nonPdfType) {
      case "image":
        return <ImageViewer file={file} fileName={file.name} />;
      case "csv":
        return <CsvViewer file={file} isTsv={ext === "tsv"} />;
      case "json":
        return <JsonViewer file={file} />;
      case "markdown":
        return <TextViewer file={file} isMarkdown />;
      case "text":
        return <TextViewer file={file} isMarkdown={false} />;
      case "html":
        return <HtmlViewer file={file} />;
      default:
        return (
          <Center className="pdf-ai-result-unsupported">
            <Stack align="center" gap="sm" maw={420} ta="center">
              <Icon name="file-text" size={44} />
              <Group gap="xs" justify="center">
                <Text fw={600} size="sm" className={privateContentClassName}>
                  {file.name}
                </Text>
                {ext && (
                  <Badge variant="light" size="sm">
                    {ext.toUpperCase()}
                  </Badge>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                {formatFileSize(file.size)}
              </Text>
              <Text size="sm" c="dimmed">
                {t(
                  "ai.preview.unsupportedFormat",
                  "In-app preview is not available for .{{ext}} files yet. You can download the file below.",
                  { ext: ext || "file" },
                )}
              </Text>
            </Stack>
          </Center>
        );
    }
  };

  return (
    <>
      <div className="pdf-ai-result-viewer">{renderPreview()}</div>
      <div className="pdf-ai-result-footer">
        {error && (
          <Alert color="red" role="alert" mb="sm">
            {error}
          </Alert>
        )}
        <Group justify="space-between" gap="sm" wrap="wrap">
          <Button variant="secondary" onClick={onClose}>
            {t("ai.preview.back", "Back to chat")}
          </Button>
          <Group gap="sm">
            {archive && (
              <Button
                variant="secondary"
                disabled={!ready || saving}
                loading={saving}
                leftSection={<Icon name="download" size={16} />}
                onClick={() => void save(archive)}
              >
                {downloadAllLabel}
              </Button>
            )}
            <Button
              disabled={!ready || saving}
              loading={saving}
              leftSection={<Icon name="download" size={16} />}
              onClick={() => void save(file)}
            >
              {downloadFileLabel}
            </Button>
          </Group>
        </Group>
      </div>
    </>
  );
}

function OfficePdfPreview({
  file,
  ext,
  pdfRenderMode,
}: {
  file: File;
  ext: string;
  pdfRenderMode: ReturnType<typeof useViewer>["pdfRenderMode"];
}) {
  const { t } = useTranslation();
  const [previewPdf, setPreviewPdf] = useState<File | null>(
    () => officePreviewCache.get(file) ?? null,
  );
  const [pdfReady, setPdfReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const cached = officePreviewCache.get(file);
    if (cached && attempt === 0) {
      setPreviewPdf(cached);
      setError("");
      return;
    }
    const controller = new AbortController();
    setPreviewPdf(null);
    setPdfReady(false);
    setError("");
    const data = new FormData();
    data.append("fileInput", file, file.name);
    apiClient
      .post<Blob>("/api/v1/convert/file/pdf", data, {
        responseType: "blob",
        suppressErrorToast: true,
        signal: controller.signal,
        timeout: 120000,
      })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        const raw = res.data;
        const bytes = await readBlobBytes(raw);
        if (controller.signal.aborted) return;
        const header = String.fromCharCode(...bytes.slice(0, 8));
        if (bytes.length < 5 || !header.includes("%PDF-")) {
          const contentType = raw.type || "unknown";
          let snippet = "";
          if (bytes.length > 0 && bytes.length < 2048) {
            try {
              snippet = new TextDecoder().decode(bytes).slice(0, 160).trim();
            } catch {
              snippet = "";
            }
          }
          throw new Error(
            `Preview server returned non-PDF data (${contentType}, ${bytes.length} bytes)${snippet ? `: ${snippet}` : "."}`,
          );
        }
        const stem = file.name.replace(/\.[^.]+$/, "") || "document";
        const pdf = new File([bytes], `${stem}-preview.pdf`, {
          type: "application/pdf",
        });
        officePreviewCache.set(file, pdf);
        setPreviewPdf(pdf);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(aiError(err));
      });
    return () => controller.abort();
  }, [file, attempt]);

  const handleReady = useCallback(() => {
    setPdfReady(true);
    setError("");
  }, []);

  const handleLoadFailed = useCallback(
    (fileKey: string, loadError: unknown) => {
      if (!mountedRef.current) return;
      const detail =
        loadError instanceof Error
          ? loadError.message
          : typeof loadError === "string"
            ? loadError
            : loadError &&
                typeof loadError === "object" &&
                "message" in loadError
              ? String((loadError as { message: unknown }).message)
              : "";
      if (detail === "The document load was cancelled.") return;
      console.error("[OfficePdfPreview] Failed to render preview PDF", {
        fileKey,
        fileName: file.name,
        error: loadError,
      });
      setPdfReady(false);
      const baseMessage = t(
        "ai.preview.officeLoadFailed",
        "Could not render the converted preview for this file.",
      );
      setError(detail ? `${baseMessage} (${detail})` : baseMessage);
    },
    [file.name, t],
  );

  if (error) {
    return (
      <Center className="pdf-ai-result-unsupported">
        <Stack align="center" gap="sm" maw={460} ta="center">
          <Icon name="file-text" size={44} />
          <Group gap="xs" justify="center">
            <Text fw={600} size="sm" className={privateContentClassName}>
              {file.name}
            </Text>
            {ext && (
              <Badge variant="light" size="sm">
                {ext.toUpperCase()}
              </Badge>
            )}
          </Group>
          <Text size="xs" c="dimmed">
            {formatFileSize(file.size)}
          </Text>
          <Alert color="red" role="alert" w="100%">
            {error}
          </Alert>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t("ai.preview.retry", "Try preview again")}
          </Button>
        </Stack>
      </Center>
    );
  }

  if (!previewPdf) {
    return (
      <Center className="pdf-ai-result-loading">
        <Loader size="sm" />
        <Text size="sm">
          {t(
            "ai.preview.convertingOffice",
            "Rendering .{{ext}} preview…",
            { ext: ext || "file" },
          )}
        </Text>
      </Center>
    );
  }

  return (
    <>
      <LocalEmbedPDF
        key={`${previewPdf.name}-${attempt}`}
        file={previewPdf}
        fileName={previewPdf.name}
        enableAnnotations={false}
        showAskAi={false}
        pdfRenderMode={pdfRenderMode}
        onDocumentReady={handleReady}
        onDocumentLoadFailed={handleLoadFailed}
      />
      {pdfReady && (
        <div className="pdf-ai-result-toolbar">
          <PdfViewerToolbar />
        </div>
      )}
    </>
  );
}
