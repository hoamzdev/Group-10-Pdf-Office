import { useEffect, useState } from "react";
import { documentHasImages } from "@editor/services/documentImageProbe";
import type { HVHFile } from "@editor/types/fileContext";
import { getPdfAccess } from "@editor/services/pdfAccessService";

export function useImageEligibility(files: HVHFile[]) {
  const selection = files.map((file) => `${file.fileId}:${file.quickKey}:${getPdfAccess(file)?.password ?? ""}`).join("|");
  const [result, setResult] = useState<{ selection: string; files: HVHFile[]; failed: boolean }>();
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    void (async () => {
      const eligible: HVHFile[] = [];
      let failed = false;
      for (const file of files) {
        if (cancelled) return;
        try {
          if (await documentHasImages(file, controller.signal)) eligible.push(file);
        } catch {
          failed = true;
        }
      }
      if (!cancelled) setResult({ selection, files: eligible, failed });
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [selection]);
  return {
    checking: files.length > 0 && result?.selection !== selection,
    eligibleFiles: result?.selection === selection ? result.files : [],
    failed: result?.selection === selection && result.failed,
  };
}
