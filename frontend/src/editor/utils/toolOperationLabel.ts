import type { TFunction } from "i18next";
import type { ToolOperation } from "@editor/types/file";

export function toolOperationLabel(
  operation: ToolOperation,
  t: TFunction,
): string {
  
  return (
    operation.label || t(`home.${operation.toolId}.title`, operation.toolId)
  );
}
