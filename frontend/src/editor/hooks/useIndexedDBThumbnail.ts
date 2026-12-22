import { useState, useEffect } from "react";
import { HVHFileStub } from "@editor/types/fileContext";
import { useIndexedDB } from "@editor/contexts/IndexedDBContext";
import { generateThumbnailForFile } from "@editor/utils/thumbnailUtils";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import {
  useFileManagement,
  useFileSelectors,
} from "@editor/contexts/FileContext";

export function useIndexedDBThumbnail(
  file: HVHFileStub | undefined | null,
): {
  thumbnail: string | null;
  isGenerating: boolean;
} {
  const [thumb, setThumb] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const indexedDB = useIndexedDB();
  const { updateHVHFileStub } = useFileManagement();
  const selectors = useFileSelectors();

  useEffect(() => {
    let cancelled = false;

    async function loadThumbnail() {
      if (!file) {
        setThumb(null);
        return;
      }

      if (file.thumbnailUrl) {
        setThumb(file.thumbnailUrl);
        return;
      }

      if (file.size >= 100 * 1024 * 1024) {
        setThumb(null);
        return;
      }

      setGenerating(true);
      try {
        if (!file.id || !indexedDB) {
          throw new Error(
            `missing prerequisite fileId=${file.id} indexedDB=${Boolean(indexedDB)}`,
          );
        }

        const loadedFile =
          selectors.getFile(file.id) ?? (await indexedDB.loadFile(file.id));
        if (!loadedFile) {
          throw new Error("not in IndexedDB (likely remote-only stub)");
        }

        const thumbnail = await generateThumbnailForFile(loadedFile);
        if (cancelled) return;

        setThumb(thumbnail);

        if (file.id && indexedDB && thumbnail) {
          try {
            await indexedDB.updateThumbnail(
              file.id,
              thumbnail,
              getPdfAccess(loadedFile)?.encrypted ?? false,
            );

            updateHVHFileStub(file.id, {
              thumbnailUrl: thumbnail,
            });
          } catch (error) {
            console.warn("Failed to persist thumbnail:", error);
          }
        }
      } catch (error) {
        console.warn("Failed to generate thumbnail for file", file.name, error);
        if (!cancelled) setThumb(null);
      } finally {
        if (!cancelled) setGenerating(false);
      }
    }

    loadThumbnail();
    return () => {
      cancelled = true;
    };
    // `generating` is intentionally NOT in the deps — it's an internal flag
    // set by this effect, and including it caused the effect to cancel
    // itself mid-flight (orphaning the render and leaving generating=true
    // stuck forever).
  }, [
    file,
    file?.thumbnailUrl,
    file?.id,
    indexedDB,
    updateHVHFileStub,
    selectors,
  ]);

  return { thumbnail: thumb, isGenerating: generating };
}
