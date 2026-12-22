import { runPdfiumScan } from "@editor/services/pdfiumScanQueue";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import {
  getPdfiumModule,
  openRawDocument,
  closeDocAndFreeBuffer,
} from "@editor/services/pdfiumService";

export async function documentHasImages(file: File, signal?: AbortSignal): Promise<boolean> {
  return runPdfiumScan(async () => {
    signal?.throwIfAborted();
    const bytes = await file.arrayBuffer();
    const m = await getPdfiumModule();
    const doc = await openRawDocument(bytes, getPdfAccess(file)?.password);
    try {
      const visited = new Set<number>();
      const containsImage = (object: number): boolean => {
        if (!object || visited.has(object)) return false;
        visited.add(object);
        const type = m.FPDFPageObj_GetType(object);
        if (type === 3) return true; 
        if (type !== 5) return false; 
        for (let i = 0; i < m.FPDFFormObj_CountObjects(object); i++) {
          if (containsImage(m.FPDFFormObj_GetObject(object, i))) return true;
        }
        return false;
      };
      for (let i = 0; i < m.FPDF_GetPageCount(doc); i++) {
        signal?.throwIfAborted();
        visited.clear();
        const page = m.FPDF_LoadPage(doc, i);
        if (!page) throw new Error("Unable to inspect PDF page");
        try {
          for (let j = 0; j < m.FPDFPage_CountObjects(page); j++) {
            if (containsImage(m.FPDFPage_GetObject(page, j))) return true;
          }
        } finally {
          m.FPDF_ClosePage(page);
        }
        
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      return false;
    } finally {
      closeDocAndFreeBuffer(m, doc);
    }
  });
}
