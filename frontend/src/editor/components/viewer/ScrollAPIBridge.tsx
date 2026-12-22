import { useLayoutEffect, useRef } from "react";
import { useScroll } from "@embedpdf/plugin-scroll/react";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useActiveDocumentId } from "@editor/components/viewer/useActiveDocumentId";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

export function ScrollAPIBridge() {
  const activeDocumentId = useActiveDocumentId();
  const documentReady = useDocumentReady();

  if (!activeDocumentId || !documentReady) {
    return null;
  }

  return (
    <ScrollAPIBridgeInner
      key={activeDocumentId}
      documentId={activeDocumentId}
    />
  );
}

function ScrollAPIBridgeInner({ documentId }: { documentId: string }) {
  const { provides: scroll, state: scrollState } = useScroll(documentId);
  const { registerBridge, triggerImmediateScrollUpdate } = useViewer();

  const scrollRef = useRef(scroll);
  useLayoutEffect(() => {
    scrollRef.current = scroll;
  }, [scroll]);

  const currentPage = scrollState?.currentPage;
  const totalPages = scrollState?.totalPages;

  useLayoutEffect(() => {
    const currentScroll = scrollRef.current;
    if (
      currentScroll &&
      currentPage !== undefined &&
      totalPages !== undefined
    ) {
      const newState = {
        currentPage,
        totalPages,
      };

      triggerImmediateScrollUpdate(newState.currentPage, newState.totalPages);

      registerBridge("scroll", {
        state: newState,
        api: currentScroll,
      });
    }

    return () => {
      registerBridge("scroll", null);
    };
  }, [currentPage, totalPages, registerBridge, triggerImmediateScrollUpdate]);

  return null;
}
