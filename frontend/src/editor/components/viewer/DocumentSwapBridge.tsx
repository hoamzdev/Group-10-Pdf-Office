import { useEffect, useRef } from "react";
import { useDocumentManagerCapability } from "@embedpdf/plugin-document-manager/react";

interface PendingDocument {
  buffer: ArrayBuffer;
  name: string;
  fileKey: string;
  password?: string;
  honorOwnerPasswords?: boolean;
}

interface DocumentSwapBridgeProps {
  pending: PendingDocument | null;
  onSwapped: (documentId: string, fileKey: string) => void;
  onFailed: (fileKey: string, error: unknown) => void;
}

export function DocumentSwapBridge({
  pending,
  onSwapped,
  onFailed,
}: DocumentSwapBridgeProps) {
  const { provides: documentManager } = useDocumentManagerCapability();
  const generationRef = useRef(0);
  const pendingRef = useRef(pending);

  useEffect(() => {
    const generation = ++generationRef.current;
    pendingRef.current = documentManager ? pending : null;
    if (!documentManager || !pending) return;
    let cancelled = false;
    let settled = false;
    const fail = (error: unknown) => {
      settled = true;
      onFailed(pending.fileKey, error);
    };
    const previousId = documentManager.getActiveDocumentId();

    void Promise.resolve()
      .then(() =>
        documentManager
          .openDocumentBuffer({
            buffer: pending.buffer,
            name: pending.name,
            password: pending.password,
            permissions: {
              enforceDocumentPermissions: pending.honorOwnerPasswords !== false,
            },
            autoActivate: false,
          })
          .toPromise(),
      )
      .then(async (response) => {

        try {
          await response.task.toPromise();
        } catch (error) {
          void documentManager
            .closeDocument(response.documentId)
            .toPromise()
            .catch(() => {});
          if (!cancelled) fail(error);
          return;
        }
        if (cancelled || generation !== generationRef.current) {
          
          void documentManager
            .closeDocument(response.documentId)
            .toPromise()
            .catch(() => {});
          return;
        }

        try {
          documentManager.setActiveDocument(response.documentId);
          settled = true;
          onSwapped(response.documentId, pending.fileKey);
          if (previousId && previousId !== response.documentId) {
            
            void documentManager
              .closeDocument(previousId)
              .toPromise()
              .catch(() => {});
          }
        } catch (error) {
          if (previousId) {
            try {
              documentManager.setActiveDocument(previousId);
            } catch {
              // Ignore rollback failure if previous document was destroyed.
            }
          }
          void documentManager
            .closeDocument(response.documentId)
            .toPromise()
            .catch(() => {});
          if (!cancelled) fail(error);
        }
      })
      .catch((error) => {

        if (!cancelled && generation === generationRef.current) fail(error);
      });

    return () => {
      cancelled = true;

      queueMicrotask(() => {
        if (
          !settled &&
          (generationRef.current === generation ||
            pendingRef.current !== pending)
        ) {
          fail(new Error("The document load was cancelled."));
        }
      });
    };
  }, [documentManager, pending, onSwapped, onFailed]);

  return null;
}
