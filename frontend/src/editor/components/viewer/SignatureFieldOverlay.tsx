
import { getDocumentBytes } from "@editor/services/documentBytesCache";
import { documentHasFormFields } from "@editor/services/documentFormProbe";
import { runPdfiumScan } from "@editor/services/pdfiumScanQueue";
import React, { useEffect, useMemo, useRef, useState, memo } from "react";
import { useTranslation } from "react-i18next";
import {
  renderSignatureFieldAppearances,
  extractSignatures,
  type SignatureFieldAppearance,
} from "@editor/services/pdfiumService";

interface SignatureFieldOverlayProps {
  pageIndex: number;
  
  pdfSource: File | Blob | null;
  
  documentId: string;
  
  pageWidth: number;
  
  pageHeight: number;
}

interface ResolvedSignatureField extends SignatureFieldAppearance {
  
  isSigned: boolean;
  
  reason?: string;
  
  time?: string;
}
let _cachedSource: File | Blob | null = null;
let _cachedFields: ResolvedSignatureField[] = [];
let _cachePromise: Promise<ResolvedSignatureField[]> | null = null;

async function resolveFields(
  source: File | Blob,
): Promise<ResolvedSignatureField[]> {
  if (source === _cachedSource && _cachePromise) return _cachePromise;
  _cachedSource = source;

  _cachePromise = (async () => {
    const buf = await getDocumentBytes(source);
    if (!(await documentHasFormFields(buf, source.size))) return [];

    const appearances = await runPdfiumScan(() =>
      renderSignatureFieldAppearances(buf),
    );
    const signatures = await runPdfiumScan(() => extractSignatures(buf));

    return appearances.map((f, i) => {

      const exactMatch = appearances.length === signatures.length;
      const matchedSig = exactMatch ? signatures[i] : undefined;
      return {
        ...f,
        isSigned: exactMatch ? i < signatures.length : signatures.length > 0,
        reason: matchedSig?.reason,
        time: matchedSig?.time,
      };
    });
  })();

  _cachedFields = await _cachePromise;
  return _cachedFields;
}

function SignatureBitmapCanvas({
  imageData,
  cssWidth,
  cssHeight,
}: {
  imageData: ImageData;
  cssWidth: number;
  cssHeight: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.putImageData(imageData, 0, 0);
  }, [imageData]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: cssWidth,
        height: cssHeight,
        display: "block",
      }}
    />
  );
}

function SignatureFieldOverlayInner({
  pageIndex,
  pdfSource,
  documentId: _documentId,
  pageWidth,
  pageHeight,
}: SignatureFieldOverlayProps) {
  const { t } = useTranslation();
  const [fields, setFields] = useState<ResolvedSignatureField[]>([]);

  useEffect(() => {
    if (!pdfSource) {
      setFields([]);
      return;
    }
    let cancelled = false;
    resolveFields(pdfSource)
      .then((res) => {
        if (!cancelled) setFields(res);
      })
      .catch(() => {
        if (!cancelled) setFields([]);
      });
    return () => {
      cancelled = true;
    };
  }, [pdfSource]);

  const pageFields = useMemo(
    () => fields.filter((f) => f.pageIndex === pageIndex),
    [fields, pageIndex],
  );

  if (pageFields.length === 0) return null;

  const getSignedTitle = (field: ResolvedSignatureField) => {
    const label = field.reason
      ? t("viewer.signatureField.signedWithReason", "Signed: {{reason}}", {
          reason: field.reason,
        })
      : t("viewer.signatureField.signed", "Signed");
    if (!field.time) return label;
    return t("viewer.signatureField.withTime", "{{label}} ({{time}})", {
      label,
      time: field.time,
    });
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 6,
      }}
      data-signature-overlay-page={pageIndex}
    >
      {pageFields.map((field, idx) => {

        const sx =
          field.sourcePageWidth > 0 ? pageWidth / field.sourcePageWidth : 1;
        const sy =
          field.sourcePageHeight > 0 ? pageHeight / field.sourcePageHeight : 1;
        const left = field.x * sx;
        const top = field.y * sy;
        const width = field.width * sx;
        const height = field.height * sy;

        if (field.imageData) {
          return (
            <div
              key={`sig-${field.fieldName}-${idx}`}
              style={{
                position: "absolute",
                left,
                top,
                width,
                height,
                overflow: "hidden",
                pointerEvents: "auto",
                cursor: "default",
              }}
              title={
                field.isSigned
                  ? getSignedTitle(field)
                  : t(
                      "viewer.signatureField.fieldTitle",
                      "Signature field: {{name}}",
                      { name: field.fieldName },
                    )
              }
            >
              <SignatureBitmapCanvas
                imageData={field.imageData}
                cssWidth={width}
                cssHeight={height}
              />
            </div>
          );
        }

        return (
          <div
            key={`sig-${field.fieldName}-${idx}`}
            style={{
              position: "absolute",
              left,
              top,
              width,
              height,
              border: field.isSigned
                ? "2px solid rgba(34, 139, 34, 0.7)"
                : "2px dashed rgba(180, 180, 180, 0.7)",
              borderRadius: 4,
              background: field.isSigned
                ? "rgba(34, 139, 34, 0.08)"
                : "rgba(200, 200, 200, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              pointerEvents: "auto",
              cursor: "default",
            }}
            title={
              field.isSigned
                ? getSignedTitle(field)
                : t(
                    "viewer.signatureField.unsignedFieldTitle",
                    "Unsigned signature field: {{name}}",
                    { name: field.fieldName },
                  )
            }
          >
            <span
              style={{
                fontSize: Math.min(height * 0.35, 14),
                color: field.isSigned
                  ? "rgba(34, 139, 34, 0.85)"
                  : "rgba(120, 120, 120, 0.85)",
                fontWeight: 600,
                textAlign: "center",
                lineHeight: 1.2,
                padding: "2px 4px",
                userSelect: "none",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
                overflow: "hidden",
                maxWidth: "100%",
              }}
            >
              {field.isSigned
                ? `🔒 ${t("viewer.signatureField.signed", "Signed")}`
                : `✎ ${t("viewer.signatureField.badge", "Signature")}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const SignatureFieldOverlay = memo(SignatureFieldOverlayInner);
export default SignatureFieldOverlay;
