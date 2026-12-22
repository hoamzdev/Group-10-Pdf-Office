import { useTranslation } from "react-i18next";
import { createToolFlow } from "@editor/components/tools/shared/createToolFlow";
import { useRemoveImageParameters } from "@editor/hooks/tools/removeImage/useRemoveImageParameters";
import { useRemoveImageOperation } from "@editor/hooks/tools/removeImage/useRemoveImageOperation";
import { useBaseTool } from "@editor/hooks/tools/shared/useBaseTool";
import { BaseToolProps, ToolComponent } from "@editor/types/tool";
import { Text } from "@mantine/core";
import { useImageEligibility } from "@editor/hooks/tools/removeImage/useImageEligibility";

const RemoveImage = (props: BaseToolProps) => {
  const { t } = useTranslation();

  const base = useBaseTool(
    "removeImage",
    useRemoveImageParameters,
    useRemoveImageOperation,
    props,
  );

  const { eligibleFiles, checking, failed } = useImageEligibility(base.selectedFiles);

  return createToolFlow({
    files: {
      selectedFiles: base.selectedFiles,
      isCollapsed: base.hasResults,
    },
    steps: [],
    executeButton: {
      text: t("removeImage.submit", "Remove Images"),
      isVisible: !base.hasResults,
      loadingText: t("loading"),
      onClick: async () => {
        if (!checking && eligibleFiles.length > 0) {
          await base.operation.executeOperation(base.params.parameters, eligibleFiles);
        }
      },
      disabled: checking || eligibleFiles.length === 0,
      endpointEnabled: base.endpointEnabled,
      paramsValid: base.params.validateParameters(),
    },
    belowExecuteButton: base.selectedFiles.length > 0 && (
      <Text size="sm" c="dimmed" role="status">
        {checking
          ? t("removeImage.checkingImages", "Đang kiểm tra ảnh trong PDF…")
          : failed
            ? t("removeImage.imageCheckFailed", "Chưa kiểm tra được ảnh. Hãy mở khóa hoặc mở lại file PDF.")
            : eligibleFiles.length === 0
              ? t("removeImage.noImages", "File PDF không có ảnh để xóa.")
              : null}
      </Text>
    ),
    review: {
      isVisible: base.hasResults,
      operation: base.operation,
      title: t("removeImage.results.title", "Remove Images Results"),
      onFileClick: base.handleThumbnailClick,
      onUndo: base.handleUndo,
    },
  });
};

RemoveImage.tool = () => useRemoveImageOperation;

export default RemoveImage as ToolComponent;
