import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { prepareAiResult } from "./aiResultService";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

describe("prepareAiResult", () => {
  it("keeps PDF artifacts as a single file", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7 test");
    const result = await prepareAiResult({
      filename: "out.pdf",
      mediaType: "application/pdf",
      base64: bytesToBase64(bytes),
    });
    expect(result.archive).toBeNull();
    expect(result.files).toHaveLength(1);
    expect(result.files[0].type).toBe("application/pdf");
  });

  it("extracts and naturally sorts image ZIP archives", async () => {
    const zip = new JSZip();
    zip.file("page-10.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    zip.file("page-2.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    const zipBytes = await zip.generateAsync({ type: "uint8array" });

    const result = await prepareAiResult({
      filename: "images.zip",
      mediaType: "application/zip",
      base64: bytesToBase64(zipBytes),
    });
    expect(result.archive?.name).toBe("images.zip");
    expect(result.files.map((f) => f.name)).toEqual(["page-2.png", "page-10.png"]);
    expect(result.files[0].type).toBe("image/png");
  });

  it("does not unzip .docx files even though they are ZIP containers", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", "<w:document/>");
    const docxBytes = await zip.generateAsync({ type: "uint8array" });

    const result = await prepareAiResult({
      filename: "report.docx",
      mediaType: "application/octet-stream",
      base64: bytesToBase64(docxBytes),
    });
    expect(result.archive).toBeNull();
    expect(result.files).toHaveLength(1);
    expect(result.files[0].name).toBe("report.docx");
    expect(result.files[0].type).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  });

  it("renames single-page PNG responses labeled as .zip", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const result = await prepareAiResult({
      filename: "doc.zip",
      mediaType: "application/zip",
      base64: bytesToBase64(pngBytes),
    });
    expect(result.archive).toBeNull();
    expect(result.files).toHaveLength(1);
    expect(result.files[0].name).toBe("doc.png");
    expect(result.files[0].type).toBe("image/png");
  });
});
