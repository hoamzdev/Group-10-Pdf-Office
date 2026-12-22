import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { BaseToolProps } from "@editor/types/tool";
import { ToolId } from "@editor/types/toolId";
import ToolLoadingFallback from "@editor/components/tools/ToolLoadingFallback";

interface ToolRendererProps extends BaseToolProps {
  selectedToolKey: ToolId;
}

const ToolRenderer = ({
  selectedToolKey,
  onPreviewFile,
  onComplete,
  onError,
}: ToolRendererProps) => {
  const { t } = useTranslation();
  
  const { toolRegistry } = useToolWorkflow();
  const selectedTool =
    selectedToolKey in toolRegistry ? toolRegistry[selectedToolKey] : undefined;

  if (selectedTool && !selectedTool.component && selectedTool.workbench) {
    return null; 
  }

  if (!selectedTool || !selectedTool.component) {
    return <div>{t("toolRenderer.notFound", { tool: selectedToolKey })}</div>;
  }

  const ToolComponent = selectedTool.component;

  return (
    <Suspense fallback={<ToolLoadingFallback toolName={selectedTool.name} />}>
      <ToolComponent
        onPreviewFile={onPreviewFile}
        onComplete={onComplete}
        onError={onError}
      />
    </Suspense>
  );
};

export default ToolRenderer;
