import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import apiClient from "@editor/services/apiClient";
import {
  getPdfiumModule,
  openRawDocumentSafe,
  setPageRotation,
  degreesToPdfiumRotation,
  saveRawDocument,
  closeDocAndFreeBuffer,
} from "@editor/services/pdfiumService";
import {
  useToolOperation,
  defineCustomTool,
  CustomProcessorResult,
  ToolOperationHook,
} from "@editor/hooks/tools/shared/useToolOperation";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";
import type {
  ToolApiParams,
  ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import {
  AutoRotateParameters,
  defaultParameters,
  validateAutoRotateParameters,
} from "@editor/hooks/tools/autoRotate/useAutoRotateParameters";

export const AUTO_ROTATE_ENDPOINT =
  "/api/v1/misc/auto-rotate-pdf" satisfies ToolEndpoint;

type AutoRotateApiParams = ToolApiParams[typeof AUTO_ROTATE_ENDPOINT];

export const autoRotateToApiParams = (
  parameters: AutoRotateParameters,
): AutoRotateApiParams => ({
  detectionMode: parameters.detectionMode,
  confidenceThreshold: parameters.confidenceThreshold,
  inferUndetected: parameters.inferUndetected,
});

export const autoRotateFromApiParams = (
  apiParams: AutoRotateApiParams,
): Partial<AutoRotateParameters> => ({
  detectionMode: apiParams.detectionMode,
  confidenceThreshold: apiParams.confidenceThreshold,
  inferUndetected: apiParams.inferUndetected,
});

export type AutoRotateMethod = "text" | "osd" | "inferred" | "none";

export interface AutoRotatePageResult {
  pageNumber: number;
  currentRotation: number;
  correction: number;
  
  confidence: number | null;
  method: AutoRotateMethod;
  apply: boolean;
  note?: string | null;
}

export interface AutoRotateReport {
  pages: AutoRotatePageResult[];
  totalPages: number;
  pagesToRotate: number;
  detectedByText: number;
  detectedByOsd: number;
  inferred: number;
  undetected: number;
}

const createAutoRotateProcessor =
  (onReport?: (report: AutoRotateReport, fileName: string) => void) =>
  async (
    parameters: AutoRotateParameters,
    files: File[],
  ): Promise<CustomProcessorResult> => {
    const outputs: File[] = [];

    for (const inputFile of files) {
      const analysisForm = new FormData();
      analysisForm.append("fileInput", inputFile);
      analysisForm.append("detectionMode", parameters.detectionMode);
      analysisForm.append(
        "confidenceThreshold",
        String(parameters.confidenceThreshold),
      );
      analysisForm.append(
        "inferUndetected",
        String(parameters.inferUndetected),
      );
      analysisForm.append("dryRun", "true");

      const analysis = await apiClient.post<AutoRotateReport>(
        AUTO_ROTATE_ENDPOINT,
        analysisForm,
      );
      const report = analysis.data;
      onReport?.(report, inputFile.name);

      const targets = report.pages
        .filter((page) => page.apply && page.correction !== 0)
        .map((page) => ({
          pageIndex: page.pageNumber - 1,
          absoluteRotation:
            (((page.currentRotation + page.correction) % 360) + 360) % 360,
        }));

      if (targets.length === 0) {
        outputs.push(inputFile);
        continue;
      }

      const pdfium = await getPdfiumModule();
      const docPtr = await openRawDocumentSafe(await inputFile.arrayBuffer());
      try {
        for (const { pageIndex, absoluteRotation } of targets) {
          await setPageRotation(
            docPtr,
            pageIndex,
            degreesToPdfiumRotation(absoluteRotation),
          );
        }
        const rotatedBytes = await saveRawDocument(docPtr);
        outputs.push(
          new File([rotatedBytes], inputFile.name, {
            type: "application/pdf",
          }),
        );
      } finally {
        closeDocAndFreeBuffer(pdfium, docPtr);
      }
    }

    return { files: outputs, consumedAllInputs: true };
  };

export const autoRotateOperationConfig = defineCustomTool<AutoRotateParameters>(
  {
    operationType: "autoRotate",
    endpoint: AUTO_ROTATE_ENDPOINT,
    customProcessor: createAutoRotateProcessor(),
    toApiParams: autoRotateToApiParams,
    fromApiParams: autoRotateFromApiParams,
    defaultParameters,
    validateParams: validateAutoRotateParameters,
  },
);

export interface AutoRotateOperationHook extends ToolOperationHook<AutoRotateParameters> {
  
  reports: { fileName: string; report: AutoRotateReport }[];
}

export const useAutoRotateOperation = (): AutoRotateOperationHook => {
  const { t } = useTranslation();
  const [reports, setReports] = useState<
    { fileName: string; report: AutoRotateReport }[]
  >([]);

  const onReport = useCallback((report: AutoRotateReport, fileName: string) => {
    setReports((previous) => [...previous, { fileName, report }]);
  }, []);

  const operation = useToolOperation<AutoRotateParameters>({
    ...autoRotateOperationConfig,
    customProcessor: useCallback(
      async (parameters: AutoRotateParameters, files: File[]) => {
        setReports([]);
        return createAutoRotateProcessor(onReport)(parameters, files);
      },
      [onReport],
    ),
    getErrorMessage: createStandardErrorHandler(
      t(
        "autoRotate.error.failed",
        "An error occurred while auto-rotating the PDF.",
      ),
    ),
  });

  return { ...operation, reports };
};
