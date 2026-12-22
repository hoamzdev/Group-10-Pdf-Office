import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNull,
  PDFNumber,
  PDFRef,
} from "@cantoo/pdf-lib";

export interface BookmarkOutlineInput {
  title: string;
  pageNumber: number;
  children?: BookmarkOutlineInput[];
}

interface BuiltOutline {
  first: PDFRef;
  last: PDFRef;
  totalCount: number;
}

function buildOutlineLevel(
  pdfDoc: PDFDocument,
  items: BookmarkOutlineInput[],
  parentRef: PDFRef,
  pageRefs: PDFRef[],
): BuiltOutline | null {
  if (items.length === 0 || pageRefs.length === 0) return null;

  const refs = items.map(() => pdfDoc.context.nextRef());
  let totalCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const ref = refs[i];
    const pageIndex = Math.min(
      Math.max(0, Math.floor(item.pageNumber) - 1),
      pageRefs.length - 1,
    );

    const dest = PDFArray.withContext(pdfDoc.context);
    dest.push(pageRefs[pageIndex]);
    dest.push(PDFName.of("XYZ"));
    dest.push(PDFNull);
    dest.push(PDFNull);
    dest.push(PDFNull);

    const dict = pdfDoc.context.obj({
      Title: PDFHexString.fromText(item.title || ""),
      Parent: parentRef,
      Dest: dest,
    }) as PDFDict;

    if (i > 0) dict.set(PDFName.of("Prev"), refs[i - 1]);
    if (i < items.length - 1) dict.set(PDFName.of("Next"), refs[i + 1]);

    totalCount += 1;
    const childResult = item.children?.length
      ? buildOutlineLevel(pdfDoc, item.children, ref, pageRefs)
      : null;
    if (childResult) {
      dict.set(PDFName.of("First"), childResult.first);
      dict.set(PDFName.of("Last"), childResult.last);
      dict.set(PDFName.of("Count"), PDFNumber.of(childResult.totalCount));
      totalCount += childResult.totalCount;
    }

    pdfDoc.context.assign(ref, dict);
  }

  return {
    first: refs[0],
    last: refs[refs.length - 1],
    totalCount,
  };
}

async function readFileBytes(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read PDF file."));
    reader.readAsArrayBuffer(file);
  });
}

export async function writePdfBookmarks(
  file: File,
  bookmarks: BookmarkOutlineInput[],
): Promise<File> {
  const bytes = await readFileBytes(file);
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error("PDF không có trang để gắn dấu trang.");
  }

  const pageRefs = pages.map((page) => page.ref);
  const outlinesRef = pdfDoc.context.nextRef();
  const rootDict = pdfDoc.context.obj({
    Type: "Outlines",
  }) as PDFDict;

  const built = buildOutlineLevel(pdfDoc, bookmarks, outlinesRef, pageRefs);
  if (built) {
    rootDict.set(PDFName.of("First"), built.first);
    rootDict.set(PDFName.of("Last"), built.last);
    rootDict.set(PDFName.of("Count"), PDFNumber.of(built.totalCount));
    pdfDoc.context.assign(outlinesRef, rootDict);
    pdfDoc.catalog.set(PDFName.of("Outlines"), outlinesRef);
  } else {
    pdfDoc.catalog.delete(PDFName.of("Outlines"));
  }

  const saved = await pdfDoc.save();
  const outputBytes = new Uint8Array(saved);
  return new File([outputBytes], file.name, { type: "application/pdf" });
}
