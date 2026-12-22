import apiClient from "./apiClient";
import type { AiArtifact, AiReply } from "./aiService";
import { writePdfBookmarks } from "@editor/utils/pdfBookmarks";

export const EDIT_TOOL_NAMES = [
  "rotatePdf",
  "removePages",
  "rearrangePages",
  "compressPdf",
  "addPageNumbers",
  "addWatermark",
  "removeBlanks",
  "autoRotatePdf",
  "addPassword",
  "removePassword",
  "addBookmark",
  "convertPdf",
] as const;

export type EditToolName = (typeof EDIT_TOOL_NAMES)[number];

export const AI_EDIT_TOOLS_PROMPT = `
Additional PDF edit tools available (call via {"calls":[{"name":"<tool>","arguments":{...}}]}):
- rotatePdf: {"angle": 90 | 180 | 270} — rotate all pages clockwise.
- removePages: {"pageNumbers": "1,3-5"} — remove specified 1-based pages.
- rearrangePages: {"pageNumbers": "3,1,2", "customMode": ""} — reorder pages (or customMode: "REVERSE_ORDER", "DUPLEX_SORT", "BOOKLET_SORT", "ODD_EVEN_SPLIT").
- compressPdf: {"optimizeLevel": 1..9, "grayscale": false} — compress PDF size.
- addPageNumbers: {"position": 1..9, "startingNumber": 1, "pagesToNumber": "", "customText": ""} — add page numbers (position 1=top-left .. 9=bottom-right, default 8=bottom-center).
- addWatermark: {"watermarkText": "CONFIDENTIAL", "opacity": 0.3, "rotation": 45, "fontSize": 36} — add text watermark.
- removeBlanks: {"threshold": 10, "whitePercent": 99.9} — remove blank pages.
- autoRotatePdf: {} — auto-orient rotated pages.
- addPassword: {"password": "...", "ownerPassword": ""} — encrypt PDF with password.
- removePassword: {"password": "..."} — decrypt PDF.
- addBookmark: {"title": "...", "pageNumber": 1} — add a bookmark pointing to pageNumber.
- convertPdf: {"format": "docx"|"pptx"|"xlsx"|"csv"|"txt"|"rtf"|"md"|"xml"|"png"|"jpg"|"cbz"} — convert PDF to another format.

If the user asks for any feature, tool, or action NOT listed above (or outside the 4 core PDF tools: getDocumentInfo, readPages, searchDocument, splitPdfAfterPage), do NOT improvise or call any other tool — reply with {"answer":"Tính năng này nằm ngoài phạm vi cho phép."}.
`.trim();

const CONVERT_ENDPOINTS: Record<string, { url: string; extra?: Record<string, string>; ext: string }> = {
  docx: { url: "/api/v1/convert/pdf/word", extra: { outputFormat: "docx" }, ext: "docx" },
  pptx: { url: "/api/v1/convert/pdf/presentation", extra: { outputFormat: "pptx" }, ext: "pptx" },
  xlsx: { url: "/api/v1/convert/pdf/xlsx", ext: "xlsx" },
  csv: { url: "/api/v1/convert/pdf/csv", ext: "csv" },
  txt: { url: "/api/v1/convert/pdf/text", extra: { outputFormat: "txt" }, ext: "txt" },
  rtf: { url: "/api/v1/convert/pdf/text", extra: { outputFormat: "rtf" }, ext: "rtf" },
  md: { url: "/api/v1/convert/pdf/markdown", ext: "md" },
  xml: { url: "/api/v1/convert/pdf/xml", ext: "xml" },
  png: { url: "/api/v1/convert/pdf/img", extra: { imageFormat: "png", singleOrMultiple: "multiple", colorType: "color", dpi: "150" }, ext: "zip" },
  jpg: { url: "/api/v1/convert/pdf/img", extra: { imageFormat: "jpg", singleOrMultiple: "multiple", colorType: "color", dpi: "150" }, ext: "zip" },
  cbz: { url: "/api/v1/convert/pdf/cbz", extra: { dpi: "150" }, ext: "cbz" },
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const comma = dataUrl.indexOf(",");
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Không đọc được kết quả PDF."));
    reader.readAsDataURL(blob);
  });
}

function appendFields(data: FormData, fields: Record<string, unknown>) {
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) data.append(k, String(v));
  }
}

const OUTPUT_MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  txt: "text/plain",
  rtf: "application/rtf",
  md: "text/markdown",
  xml: "application/xml",
  cbz: "application/vnd.comicbook+zip",
};

function inferOutputMimeType(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const ext = dot >= 0 ? filename.slice(dot + 1).toLowerCase() : "";
  return OUTPUT_MIME_TYPES[ext] ?? "application/octet-stream";
}

async function postPdfTool(
  url: string,
  file: File,
  fields: Record<string, unknown>,
  outputName: string,
  signal: AbortSignal,
  mode: "in-place" | "new-file" = "in-place",
): Promise<AiArtifact> {
  const data = new FormData();
  data.append("fileInput", file, file.name);
  appendFields(data, fields);
  const res = await apiClient.post<Blob>(url, data, {
    responseType: "blob",
    suppressErrorToast: true,
    signal,
    timeout: 120000,
  });
  const blob = res.data;
  const mediaType =
    blob.type && blob.type !== "application/octet-stream"
      ? blob.type
      : inferOutputMimeType(outputName);
  const base64 = await blobToBase64(blob);
  return { filename: outputName, mediaType, base64, mode };
}

export function isEditToolName(name: string): name is EditToolName {
  return (EDIT_TOOL_NAMES as readonly string[]).includes(name);
}

export async function executeEditTool(
  name: EditToolName,
  args: Record<string, unknown>,
  file: File,
  pages: number[],
  signal: AbortSignal,
): Promise<AiReply> {
  const stem = file.name.replace(/\.pdf$/i, "") || "document";

  switch (name) {
    case "rotatePdf": {
      const rawAngle = Number(args.angle ?? 90);
      const angle = ((((Math.round(rawAngle / 90) * 90) % 360) + 360) % 360) || 90;
      const artifact = await postPdfTool("/api/v1/general/rotate-pdf", file, { angle }, `${stem}-rotated.pdf`, signal);
      return { answer: `Đã xoay toàn bộ trang PDF ${angle}° và áp dụng trực tiếp vào tài liệu.`, pages, artifact };
    }
    case "removePages": {
      const pageNumbers = String(args.pageNumbers ?? "").replace(/\s+/g, "");
      if (!pageNumbers) throw new Error("Thiếu danh sách trang cần xóa.");
      const artifact = await postPdfTool("/api/v1/general/remove-pages", file, { pageNumbers }, `${stem}-removed.pdf`, signal);
      return { answer: `Đã xóa các trang (${pageNumbers}) và áp dụng trực tiếp vào tài liệu.`, pages, artifact };
    }
    case "rearrangePages": {
      const pageNumbers = String(args.pageNumbers ?? "").replace(/\s+/g, "");
      const customMode = args.customMode ? String(args.customMode) : undefined;
      const artifact = await postPdfTool("/api/v1/general/rearrange-pages", file, { pageNumbers, customMode }, `${stem}-reordered.pdf`, signal);
      return { answer: "Đã sắp xếp lại thứ tự trang PDF và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "compressPdf": {
      const optimizeLevel = Math.min(9, Math.max(1, Math.round(Number(args.optimizeLevel ?? 5))));
      const grayscale = Boolean(args.grayscale ?? false);
      const artifact = await postPdfTool("/api/v1/misc/compress-pdf", file, { optimizeLevel, grayscale, lineArt: false, linearize: false }, `${stem}-compressed.pdf`, signal);
      return { answer: `Đã nén PDF (mức ${optimizeLevel}) và áp dụng trực tiếp vào tài liệu.`, pages, artifact };
    }
    case "addPageNumbers": {
      const position = Math.min(9, Math.max(1, Math.round(Number(args.position ?? 8))));
      const startingNumber = Math.max(1, Math.round(Number(args.startingNumber ?? 1)));
      const artifact = await postPdfTool(
        "/api/v1/misc/add-page-numbers",
        file,
        {
          position,
          startingNumber,
          fontSize: 12,
          fontType: "helvetica",
          fontColor: "#000000",
          customMargin: "medium",
          showPageNumber: true,
          pagesToNumber: args.pagesToNumber ? String(args.pagesToNumber) : "",
          customText: args.customText ? String(args.customText) : "",
        },
        `${stem}-numbered.pdf`,
        signal,
      );
      return { answer: "Đã đánh số trang PDF và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "addWatermark": {
      const watermarkText = String(args.watermarkText ?? "CONFIDENTIAL");
      const opacity = Math.min(1, Math.max(0.05, Number(args.opacity ?? 0.3)));
      const rotation = Number(args.rotation ?? 45);
      const fontSize = Math.max(8, Number(args.fontSize ?? 36));
      const artifact = await postPdfTool(
        "/api/v1/security/add-watermark",
        file,
        {
          watermarkType: "text",
          watermarkText,
          fontSize,
          rotation,
          opacity,
          widthSpacer: 50,
          heightSpacer: 50,
          alphabet: "",
          customColor: "#888888",
          convertPDFToImage: false,
        },
        `${stem}-watermarked.pdf`,
        signal,
      );
      return { answer: `Đã đóng dấu watermark "${watermarkText}" và áp dụng trực tiếp vào tài liệu.`, pages, artifact };
    }
    case "removeBlanks": {
      const threshold = Number(args.threshold ?? 10);
      const whitePercent = Number(args.whitePercent ?? 99.9);
      const artifact = await postPdfTool("/api/v1/misc/remove-blanks", file, { threshold, whitePercent, includeBlankPages: false }, `${stem}-no-blanks.pdf`, signal);
      return { answer: "Đã xóa các trang trắng và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "autoRotatePdf": {
      const artifact = await postPdfTool("/api/v1/misc/auto-rotate-pdf", file, {}, `${stem}-autorotated.pdf`, signal);
      return { answer: "Đã tự động căn chỉnh hướng trang PDF và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "addPassword": {
      const password = String(args.password ?? "");
      if (!password) throw new Error("Thiếu mật khẩu cần đặt.");
      const artifact = await postPdfTool(
        "/api/v1/security/add-password",
        file,
        { password, ownerPassword: String(args.ownerPassword ?? ""), keyLength: 128 },
        `${stem}-protected.pdf`,
        signal,
      );
      return { answer: "Đã đặt mật khẩu bảo vệ PDF và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "removePassword": {
      const password = String(args.password ?? "");
      const artifact = await postPdfTool("/api/v1/security/remove-password", file, { password }, `${stem}-unlocked.pdf`, signal);
      return { answer: "Đã gỡ mật khẩu khỏi PDF và áp dụng trực tiếp vào tài liệu.", pages, artifact };
    }
    case "addBookmark": {
      const title = String(args.title ?? "").trim();
      const pageNumber = Math.max(1, Math.round(Number(args.pageNumber ?? 1)));
      if (!title) throw new Error("Thiếu tiêu đề dấu trang.");
      const updated = await writePdfBookmarks(file, [{ title, pageNumber }]);
      const base64 = await blobToBase64(updated);
      return {
        answer: `Đã thêm dấu trang "${title}" tại trang ${pageNumber} và áp dụng trực tiếp vào tài liệu.`,
        pages,
        artifact: { filename: `${stem}-bookmarked.pdf`, mediaType: "application/pdf", base64, mode: "in-place" },
      };
    }
    case "convertPdf": {
      const format = String(args.format ?? "").toLowerCase();
      const spec = CONVERT_ENDPOINTS[format];
      if (!spec) throw new Error(`Định dạng chuyển đổi không được hỗ trợ: ${format}`);
      const artifact = await postPdfTool(spec.url, file, spec.extra ?? {}, `${stem}.${spec.ext}`, signal, "new-file");
      return { answer: `Đã chuyển đổi PDF sang ${format.toUpperCase()} (${artifact.filename}).`, pages, artifact };
    }
  }
}
