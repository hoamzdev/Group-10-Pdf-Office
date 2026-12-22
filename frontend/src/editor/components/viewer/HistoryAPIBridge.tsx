import { useImperativeHandle, forwardRef, useEffect, useRef } from "react";
import { useHistoryCapability } from "@embedpdf/plugin-history/react";
import { useAnnotationCapability } from "@embedpdf/plugin-annotation/react";
import { useSignature } from "@editor/contexts/SignatureContext";
import { uuidV4, PdfAnnotationSubtype } from "@embedpdf/models";
import type { PdfAnnotationObject } from "@embedpdf/models";
import type {
  HistoryAPI,
  AnnotationEvent,
} from "@editor/components/viewer/viewerTypes";

type SignatureAnnotation = PdfAnnotationObject & {
  imageSrc?: string;
  object?: { pageIndex?: number };
};
import {
  ANNOTATION_RECREATION_DELAY_MS,
  ANNOTATION_VERIFICATION_DELAY_MS,
} from "@editor/constants/app";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

export const HistoryAPIBridge = forwardRef<HistoryAPI>(
  function HistoryAPIBridge(_, ref) {
    const { provides: historyApi } = useHistoryCapability();
    const { provides: annotationApi } = useAnnotationCapability();
    const { getImageData, storeImageData } = useSignature();
    const documentReady = useDocumentReady();
    const restoringIds = useRef<Set<string>>(new Set());

    useEffect(() => {
      if (!annotationApi || !documentReady) return;

      const handleAnnotationEvent = (event: AnnotationEvent) => {
        if (event.type === "loaded") return;

        const annotation: SignatureAnnotation = event.annotation;

        if (
          annotation &&
          annotation.type === PdfAnnotationSubtype.STAMP &&
          annotation.id &&
          annotation.imageSrc
        ) {
          const storedImageData = getImageData(annotation.id);
          if (!storedImageData) {
            storeImageData(annotation.id, annotation.imageSrc);
          }
        }

        if (
          annotation &&
          annotation.type === PdfAnnotationSubtype.STAMP &&
          annotation.id
        ) {
          
          if (restoringIds.current.has(annotation.id)) {
            restoringIds.current.delete(annotation.id);
            return;
          }

          const storedImageData = getImageData(annotation.id);
          
          if (
            storedImageData &&
            annotation.imageSrc &&
            annotation.imageSrc !== storedImageData
          ) {
            const newId = uuidV4();
            restoringIds.current.add(newId);
            storeImageData(newId, storedImageData);

            const pageIndex =
              event.pageIndex ??
              annotation.pageIndex ??
              annotation.object?.pageIndex ??
              0;
            const rect = annotation.rect;

            try {
              annotationApi.deleteAnnotation(pageIndex, annotation.id);
              setTimeout(() => {
                annotationApi.createAnnotation(pageIndex, {
                  type: annotation.type,
                  rect,
                  author: annotation.author || "Digital Signature",
                  subject: annotation.subject || "Digital Signature",
                  pageIndex,
                  id: newId,
                  created: annotation.created || new Date(),
                  imageSrc: storedImageData,
                  contents: storedImageData,
                  data: storedImageData,
                  appearance: storedImageData,
                });
              }, ANNOTATION_RECREATION_DELAY_MS);
            } catch (restoreError) {
              console.error(
                "HistoryAPI: Failed to restore cropped signature:",
                restoreError,
              );
            }
            return;
          }
        }

        if (event.type === "create" && event.committed) {
          
          if (
            annotation &&
            annotation.type === PdfAnnotationSubtype.STAMP &&
            annotation.id
          ) {
            getImageData(annotation.id);

            setTimeout(() => {
              const currentStoredData = getImageData(annotation.id);
              
              if (
                currentStoredData &&
                (!annotation.imageSrc ||
                  annotation.imageSrc !== currentStoredData)
              ) {
                
                const newId = uuidV4();

                const restoredData = {
                  type: annotation.type,
                  rect: annotation.rect,
                  author: annotation.author || "Digital Signature",
                  subject: annotation.subject || "Digital Signature",
                  pageIndex: event.pageIndex,
                  id: newId,
                  created: annotation.created || new Date(),
                  imageSrc: currentStoredData,
                };

                storeImageData(newId, currentStoredData);

                try {
                  annotationApi.deleteAnnotation(
                    event.pageIndex,
                    annotation.id,
                  );
                  
                  setTimeout(() => {
                    annotationApi.createAnnotation(
                      event.pageIndex,
                      restoredData,
                    );
                  }, ANNOTATION_RECREATION_DELAY_MS);
                } catch (error) {
                  console.error(
                    "HistoryAPI: Failed to restore annotation:",
                    error,
                  );
                }
              }
            }, ANNOTATION_VERIFICATION_DELAY_MS);
          }
        }
      };

      const unsubscribe = annotationApi.onAnnotationEvent(
        handleAnnotationEvent,
      );

      return () => {
        unsubscribe();
      };
    }, [annotationApi, documentReady, getImageData, storeImageData]);

    useImperativeHandle(
      ref,
      () => ({
        undo: () => {
          if (historyApi) {
            historyApi.undo();
          }
        },

        redo: () => {
          if (historyApi) {
            historyApi.redo();
          }
        },

        canUndo: () => {
          return historyApi ? historyApi.canUndo() : false;
        },

        canRedo: () => {
          return historyApi ? historyApi.canRedo() : false;
        },

        isReady: () => !!historyApi && documentReady,

        purgeByMetadata: <T,>(
          predicate: (metadata: T | undefined) => boolean,
          topic?: string,
        ) => {
          if (historyApi?.purgeByMetadata) {
            return historyApi.purgeByMetadata(predicate, topic);
          }
          return 0;
        },

        subscribe: (listener: () => void) => {
          if (!historyApi?.onHistoryChange) {
            return () => {};
          }

          const wrapped = () => listener();
          const unsubscribe = historyApi.onHistoryChange(wrapped);
          listener();

          if (typeof unsubscribe === "function") {
            return unsubscribe;
          }
          return () => {};
        },
      }),
      [historyApi],
    );

    return null; 
  },
);

HistoryAPIBridge.displayName = "HistoryAPIBridge";
