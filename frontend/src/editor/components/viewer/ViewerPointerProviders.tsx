import { useEffect, useState, type ReactNode } from "react";
import {
  GlobalPointerProvider,
  PagePointerProvider,
  useInteractionManagerCapability,
} from "@embedpdf/plugin-interaction-manager/react";

export const POINTER_MODE = "pointerMode";

export const PAGE_POINTER_LAYER_CLASS = "pdf-page-pointer-layer";

export function finishPendingPageShape(): void {
  document
    .querySelectorAll(`.${PAGE_POINTER_LAYER_CLASS}`)
    .forEach((layer) =>
      layer.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, cancelable: true }),
      ),
    );
}

function useActiveInteractionMode(documentId: string): string | null {
  const { provides: interactionManager } = useInteractionManagerCapability();
  const [mode, setMode] = useState<string | null>(null);

  useEffect(() => {
    if (!interactionManager) return;
    const scope = interactionManager.forDocument(documentId);
    setMode(scope.getActiveInteractionMode()?.id ?? null);
    return scope.onModeChange((next) => setMode(next));
  }, [interactionManager, documentId]);

  return mode;
}

export function ViewerGlobalPointerProvider({
  documentId,
  children,
}: {
  documentId: string;
  children: ReactNode;
}) {
  const mode = useActiveInteractionMode(documentId);

  return (
    <GlobalPointerProvider
      documentId={documentId}
      
      data-viewer-touch-scroll={mode === POINTER_MODE ? "on" : "off"}
    >
      {children}
    </GlobalPointerProvider>
  );
}

export function ViewerPagePointerProvider({
  documentId,
  pageIndex,
  children,
}: {
  documentId: string;
  pageIndex: number;
  children: ReactNode;
}) {
  return (
    <PagePointerProvider
      documentId={documentId}
      pageIndex={pageIndex}
      
      className={PAGE_POINTER_LAYER_CLASS}
    >
      {children}
    </PagePointerProvider>
  );
}
