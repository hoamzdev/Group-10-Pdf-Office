import { useTranslation } from "react-i18next";
import {
  useToolOperation,
  defineSingleFileTool,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  fileOnlyMapping,
  objectToFormData,
  type ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";
import {
  SingleLargePageParameters,
  defaultParameters,
} from "@editor/hooks/tools/singleLargePage/useSingleLargePageParameters";

const ENDPOINT = "/api/v1/general/pdf-to-single-page" satisfies ToolEndpoint;

const { toApiParams, fromApiParams } = fileOnlyMapping();

export const buildSingleLargePageFormData = (
  _parameters: SingleLargePageParameters,
  file: File,
): FormData => objectToFormData(toApiParams(), { fileInput: file });

export const singleLargePageOperationConfig = defineSingleFileTool({
  buildFormData: buildSingleLargePageFormData,
  toApiParams,
  fromApiParams,
  operationType: "pdfToSinglePage",
  endpoint: ENDPOINT,
  defaultParameters,
});

export const useSingleLargePageOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<SingleLargePageParameters>({
    ...singleLargePageOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t(
        "pdfToSinglePage.error.failed",
        "An error occurred while converting to single page.",
      ),
    ),
  });
};
