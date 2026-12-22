import { useLayoutEffect, useRef, type MutableRefObject } from "react";
import { useSpread, SpreadMode } from "@embedpdf/plugin-spread/react";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useActiveDocumentId } from "@editor/components/viewer/useActiveDocumentId";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

export function SpreadAPIBridge() {
  const activeDocumentId = useActiveDocumentId();
  const documentReady = useDocumentReady();

  const lastDualModeRef = useRef<SpreadMode>(SpreadMode.Odd);

  if (!activeDocumentId || !documentReady) {
    return null;
  }

  return (
    <SpreadAPIBridgeInner
      key={activeDocumentId}
      documentId={activeDocumentId}
      lastDualModeRef={lastDualModeRef}
    />
  );
}

function SpreadAPIBridgeInner({
  documentId,
  lastDualModeRef,
}: {
  documentId: string;
  lastDualModeRef: MutableRefObject<SpreadMode>;
}) {
  const { provides: spread, spreadMode } = useSpread(documentId);
  const { registerBridge, triggerImmediateSpreadUpdate } = useViewer();

  const spreadRef = useRef(spread);
  useLayoutEffect(() => {
    spreadRef.current = spread;
  }, [spread]);

  useLayoutEffect(() => {
    const currentSpread = spreadRef.current;
    if (!currentSpread || spreadMode === undefined) {
      return;
    }

    if (spreadMode !== SpreadMode.None) {
      lastDualModeRef.current = spreadMode;
    }

    registerBridge("spread", {
      state: { spreadMode },
      api: {
        setSpreadMode: (mode: SpreadMode) => {
          currentSpread.setSpreadMode(mode);
        },
        getSpreadMode: () => currentSpread.getSpreadMode(),
        toggleSpreadMode: () => {
          const current = currentSpread.getSpreadMode();
          const nextMode =
            current === SpreadMode.None
              ? lastDualModeRef.current
              : SpreadMode.None;
          currentSpread.setSpreadMode(nextMode);
        },
        SpreadMode,
      },
    });

    triggerImmediateSpreadUpdate(spreadMode);

    return () => {
      registerBridge("spread", null);
    };
  }, [
    spreadMode,
    registerBridge,
    triggerImmediateSpreadUpdate,
    lastDualModeRef,
  ]);

  return null;
}
