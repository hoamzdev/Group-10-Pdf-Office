import { useEffect, useRef } from "react";
import { usePan } from "@embedpdf/plugin-pan/react";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useActiveDocumentId } from "@editor/components/viewer/useActiveDocumentId";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

export function PanAPIBridge() {
  const activeDocumentId = useActiveDocumentId();
  const documentReady = useDocumentReady();

  if (!activeDocumentId || !documentReady) {
    return null;
  }

  return <PanAPIBridgeInner documentId={activeDocumentId} />;
}

function PanAPIBridgeInner({ documentId }: { documentId: string }) {
  const { provides: pan, isPanning } = usePan(documentId);
  const { registerBridge, triggerImmediatePanUpdate } = useViewer();

  const panRef = useRef(pan);
  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  useEffect(() => {
    const currentPan = panRef.current;
    if (currentPan) {
      const newState = {
        isPanning,
      };

      registerBridge("pan", {
        state: newState,
        api: {
          enable: () => {
            currentPan.enablePan();
          },
          disable: () => {
            currentPan.disablePan();
          },
          toggle: () => {
            currentPan.togglePan();
          },
        },
      });

      triggerImmediatePanUpdate(isPanning);
    }

    return () => {
      registerBridge("pan", null);
    };
  }, [documentId, isPanning, registerBridge, triggerImmediatePanUpdate]);

  useEffect(() => {
    return () => {
      triggerImmediatePanUpdate(false);
    };
  }, [triggerImmediatePanUpdate]);

  return null;
}
