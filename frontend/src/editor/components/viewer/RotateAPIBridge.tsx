import { useEffect, useLayoutEffect, useRef } from "react";
import { useRotate } from "@embedpdf/plugin-rotate/react";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useActiveDocumentId } from "@editor/components/viewer/useActiveDocumentId";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

export function RotateAPIBridge() {
  const activeDocumentId = useActiveDocumentId();
  const documentReady = useDocumentReady();

  if (!activeDocumentId || !documentReady) {
    return null;
  }

  return (
    <RotateAPIBridgeInner
      key={activeDocumentId}
      documentId={activeDocumentId}
    />
  );
}

function RotateAPIBridgeInner({ documentId }: { documentId: string }) {
  const { provides: rotate, rotation } = useRotate(documentId);
  const { registerBridge, triggerImmediateRotationUpdate } = useViewer();
  const isRotateAvailable = rotate !== null;

  const rotateRef = useRef(rotate);
  useLayoutEffect(() => {
    rotateRef.current = rotate;
  }, [rotate]);

  useEffect(() => {
    const currentRotate = rotateRef.current;
    if (!currentRotate) return;

    triggerImmediateRotationUpdate(currentRotate.getRotation());
    return currentRotate.onRotateChange((nextRotation) => {
      triggerImmediateRotationUpdate(nextRotation);
    });
  }, [documentId, isRotateAvailable, triggerImmediateRotationUpdate]);

  useLayoutEffect(() => {
    const currentRotate = rotateRef.current;
    if (currentRotate) {
      const newState = {
        rotation,
      };

      registerBridge("rotation", {
        state: newState,
        api: {
          rotateForward: () => currentRotate.rotateForward(),
          rotateBackward: () => currentRotate.rotateBackward(),
          setRotation: (rotationValue: number) =>
            currentRotate.setRotation(rotationValue),
          getRotation: () => rotation,
        },
      });
    }

    return () => {
      registerBridge("rotation", null);
    };
  }, [rotation, isRotateAvailable, registerBridge]);

  return null;
}
