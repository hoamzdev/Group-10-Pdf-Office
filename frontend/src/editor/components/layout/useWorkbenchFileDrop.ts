import { useSyncExternalStore, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { useFileSelectors } from "@editor/contexts/FileContext";
import { useFileHandler } from "@editor/hooks/useFileHandler";
import { useDropzoneFiles } from "@editor/hooks/useDropzoneFiles";
import { alert } from "@editor/components/toast";

let dragDepth = 0;
let dragOver = false;
const listeners = new Set<() => void>();

const STALE_DRAG_MS = 1500;
let lastDragOverAt = 0;
let staleDragCheck: ReturnType<typeof setInterval> | undefined;

function setDragDepth(depth: number) {
  dragDepth = Math.max(0, depth);
  const next = dragDepth > 0;
  if (next === dragOver) return;
  dragOver = next;
  clearInterval(staleDragCheck);
  if (next) {
    lastDragOverAt = Date.now();
    staleDragCheck = setInterval(() => {
      if (Date.now() - lastDragOverAt > STALE_DRAG_MS) setDragDepth(0);
    }, 500);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIsWorkbenchFileDragOver(): boolean {
  return useSyncExternalStore(subscribe, () => dragOver);
}

export function useWorkbenchFileDrop(enabled: boolean) {
  const { t } = useTranslation();
  const { addFiles } = useFileHandler();
  const getDropzoneFiles = useDropzoneFiles();
  const fileSelectors = useFileSelectors();

  const isExternalFileDrag = (e: DragEvent<HTMLElement>) =>
    enabled &&
    e.currentTarget.contains(e.target as Node) &&
    e.dataTransfer.types.includes("Files");

  const reportFailure = (cause: unknown, dropped: number, added: number) => {
    
    const failed = Math.max(1, dropped - added);
    alert({
      alertType: "error",
      title:
        dropped === 1
          ? t("workbench.dropFailedSingle", "Your file couldn't be added")
          : t(
              "workbench.dropFailedSome",
              "{{failed}} of your files couldn't be added",
              { failed },
            ),
      body: cause instanceof Error ? cause.message : undefined,
      expandable: false,
      durationMs: 5000,
    });
  };

  const onDragEnter = (e: DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    setDragDepth(dragDepth + 1);
  };
  const onDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e)) return;
    setDragDepth(dragDepth - 1);
  };
  const onDragOver = (e: DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e)) return;
    lastDragOverAt = Date.now();
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDrop = async (e: DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    setDragDepth(0);
    const dropped = await getDropzoneFiles(e);
    const files = dropped.filter((item) => item instanceof File);
    if (files.length === 0) return;
    const openBefore = fileSelectors.getHVHFileStubs().length;
    try {
      await addFiles(files);
    } catch (cause) {

      const added = fileSelectors.getHVHFileStubs().length - openBefore;
      reportFailure(cause, files.length, added);
    }
  };

  return { onDragEnter, onDragLeave, onDragOver, onDrop };
}
