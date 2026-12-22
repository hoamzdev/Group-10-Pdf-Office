import { useTranslation } from "react-i18next";
import {
  useToolOperation,
  defineMultiFileTool,
} from "@editor/hooks/tools/shared/useToolOperation";
import {
  objectToFormData,
  type ToolApiParams,
  type ToolEndpoint,
} from "@editor/hooks/tools/shared/toolApiMapping";
import { createStandardErrorHandler } from "@editor/utils/toolErrorHandler";
import {
  MergeParameters,
  defaultParameters,
} from "@editor/hooks/tools/merge/useMergeParameters";

const ENDPOINT = "/api/v1/general/merge-pdfs" satisfies ToolEndpoint;
type MergeApiParams = ToolApiParams[typeof ENDPOINT];

export const mergeToApiParams = (
  parameters: MergeParameters,
): MergeApiParams => ({
  
  sortType: "orderProvided",
  removeCertSign: parameters.removeDigitalSignature ?? false,
  generateToc: parameters.generateTableOfContents ?? false,
});

export const mergeFromApiParams = (
  apiParams: MergeApiParams,
): Partial<MergeParameters> => ({
  removeDigitalSignature:
    apiParams.removeCertSign ?? defaultParameters.removeDigitalSignature,
  generateTableOfContents:
    apiParams.generateToc ?? defaultParameters.generateTableOfContents,
});

const buildFormData = (
  parameters: MergeParameters,
  files: File[],
): FormData => {
  const formData = objectToFormData(mergeToApiParams(parameters), {
    fileInput: files,
  });

  const clientIds: string[] = files.map((f) =>
    String((f as { fileId?: string }).fileId || f.name),
  );
  formData.append("clientFileIds", JSON.stringify(clientIds));
  return formData;
};

export const mergeOperationConfig = defineMultiFileTool({
  buildFormData,
  toApiParams: mergeToApiParams,
  fromApiParams: mergeFromApiParams,
  operationType: "merge",
  endpoint: ENDPOINT,
  filePrefix: "merged_",
  defaultParameters,
});

export const useMergeOperation = () => {
  const { t } = useTranslation();

  return useToolOperation<MergeParameters>({
    ...mergeOperationConfig,
    getErrorMessage: createStandardErrorHandler(
      t("merge.error.failed", "An error occurred while merging the PDFs."),
    ),
  });
};
