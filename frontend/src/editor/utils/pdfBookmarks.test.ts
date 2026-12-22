import { describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber } from "@cantoo/pdf-lib";
import { writePdfBookmarks } from "./pdfBookmarks";

describe("writePdfBookmarks", () => {
  it("writes Unicode bookmark outlines and nested children into a PDF client-side", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    const bytes = await doc.save();
    const file = new File([new Uint8Array(bytes)], "sample.pdf", {
      type: "application/pdf",
    });

    const updated = await writePdfBookmarks(file, [
      {
        title: "Chương 1: Giới thiệu",
        pageNumber: 1,
        children: [{ title: "Mục 1.1", pageNumber: 2 }],
      },
      { title: "Chương 2", pageNumber: 2 },
    ]);

    const reloadedBytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(updated);
    });
    const reloaded = await PDFDocument.load(reloadedBytes);
    const outlines = reloaded.catalog.lookup(PDFName.of("Outlines"), PDFDict);
    expect((outlines.get(PDFName.of("Count")) as PDFNumber).asNumber()).toBe(3);

    const first = outlines.lookup(PDFName.of("First"), PDFDict);
    expect((first.get(PDFName.of("Title")) as PDFHexString).decodeText()).toBe(
      "Chương 1: Giới thiệu",
    );
    const child = first.lookup(PDFName.of("First"), PDFDict);
    expect((child.get(PDFName.of("Title")) as PDFHexString).decodeText()).toBe(
      "Mục 1.1",
    );
  });
});
