import {
  TOOL_FORMATS,
  TOOL_FORMAT_EXTENSIONS,
  type ToolFormat,
} from "@editor/types/toolIO";
import type { HVHFileStub } from "@editor/types/fileContext";

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("File could not be read as a data URL"));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function getFileDate(file: File | { lastModified: number }): string {
  if (file.lastModified) {
    return new Date(file.lastModified).toLocaleString();
  }
  return "Unknown";
}

export function getFileSize(file: File | { size: number }): string {
  if (!file.size) return "Unknown";
  return formatFileSize(file.size);
}

export function detectFileExtension(filename: string): string {
  if (!filename || typeof filename !== "string") return "";

  const parts = filename.split(".");
  
  if (parts.length <= 1) return "";

  let extension = parts[parts.length - 1].toLowerCase();

  if (extension === "jpeg") extension = "jpg";

  return extension;
}

export function getFilenameWithoutExtension(
  filename: string,
  options: { preserveCase?: boolean } = {},
): string {
  if (!filename || typeof filename !== "string") return "";

  const { preserveCase = false } = options;
  const withoutExtension = filename.replace(/\.[^.]+$/, "");

  return preserveCase ? withoutExtension : withoutExtension.toLowerCase();
}

export function splitFileName(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
}

export const ILLEGAL_FILE_NAME_CHARS = /[\\/:*?"<>|]/;

export function isPdfFile(
  file: { name?: string; type?: string } | File | Blob | null | undefined,
): boolean {
  if (!file) return false;

  const name = "name" in file ? file.name : undefined;
  const type = file.type;

  if (type === "application/pdf") return true;

  if (name) {
    const ext = detectFileExtension(name);
    if (ext === "pdf") return true;
  }

  return false;
}

export function getFileFormats(
  file: Pick<HVHFileStub, "name" | "type" | "processedFile">,
): ToolFormat[] {
  if (file.processedFile?.isEncrypted) return ["PDF_ENCRYPTED"];
  if (isPdfFile(file)) return ["PDF"];
  const extension = detectFileExtension(file.name);
  return TOOL_FORMATS.filter((format) => {
    const extensions: readonly string[] = TOOL_FORMAT_EXTENSIONS[format];
    return extensions.includes(extension);
  });
}

export type NonPdfFileType =
  | "image"
  | "csv"
  | "json"
  | "text"
  | "markdown"
  | "html"
  | "unknown";

export const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "bmp",
  "svg",
  "tiff",
  "tif",
  "webp",
]);
const CSV_EXTENSIONS = new Set(["csv", "tsv"]);
const JSON_EXTENSIONS = new Set(["json"]);
const TEXT_EXTENSIONS = new Set(["txt"]);
const MARKDOWN_EXTENSIONS = new Set(["md", "markdown"]);
const HTML_EXTENSIONS = new Set(["html", "htm"]);

export const VIEWER_SUPPORTED_EXTENSIONS: string[] = [
  "pdf",
  ...IMAGE_EXTENSIONS,
  ...CSV_EXTENSIONS,
  ...JSON_EXTENSIONS,
  ...TEXT_EXTENSIONS,
  ...MARKDOWN_EXTENSIONS,
  ...HTML_EXTENSIONS,
];

export function detectNonPdfFileType(
  file: { name?: string; type?: string } | File | null | undefined,
): NonPdfFileType {
  if (!file) return "unknown";

  const name = "name" in file ? file.name : undefined;
  const mimeType = file.type ?? "";

  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "text/csv") return "csv";
  if (mimeType === "text/tab-separated-values") return "csv";
  if (mimeType === "application/json") return "json";
  if (mimeType === "text/html") return "html";
  if (mimeType === "text/markdown") return "markdown";

  if (name) {
    const ext = detectFileExtension(name);
    if (IMAGE_EXTENSIONS.has(ext)) return "image";
    if (CSV_EXTENSIONS.has(ext)) return "csv";
    if (JSON_EXTENSIONS.has(ext)) return "json";
    if (MARKDOWN_EXTENSIONS.has(ext)) return "markdown";
    if (TEXT_EXTENSIONS.has(ext)) return "text";
    if (HTML_EXTENSIONS.has(ext)) return "html";
  }

  return "unknown";
}
