import React from "react";
import { Stack, Text } from "@mantine/core";
import {
  createToolSteps,
  ToolStepProvider,
} from "@editor/components/tools/shared/ToolStep";
import { ScopedOperationButton } from "@editor/components/tools/shared/ScopedOperationButton";
import { ToolOperationHook } from "@editor/hooks/tools/shared/useToolOperation";
import {
  ToolWorkflowTitle,
  ToolWorkflowTitleProps,
} from "@editor/components/tools/shared/ToolWorkflowTitle";
import { HVHFile } from "@editor/types/fileContext";
import type { TooltipTip } from "@editor/types/tips";
import type { ExecuteDisabledReason } from "@editor/hooks/tools/shared/toolOperationTypes";
import classes from "@editor/components/tools/shared/createToolFlow.module.css";
import { ToolFileEligibility } from "@editor/contexts/ToolFileEligibilityContext";
import { PdfProtectionResult } from "@editor/components/tools/shared/PdfProtectionResult";

export interface FilesStepConfig {
  selectedFiles: HVHFile[];
  isCollapsed?: boolean;
  minFiles?: number;
  onCollapsedClick?: () => void;
  isVisible?: boolean;
}

export interface MiddleStepConfig {
  title: string;
  isVisible?: boolean;
  isCollapsed?: boolean;
  onCollapsedClick?: () => void;
  content: React.ReactNode;
  tooltip?: {
    content?: React.ReactNode;
    tips?: TooltipTip[];
    header?: {
      title: string;
      logo?: React.ReactNode;
    };
  };
}

export interface ExecuteButtonConfig {
  text: string;
  loadingText: string;
  onClick: () => Promise<void>;
  isVisible?: boolean;
  
  endpointEnabled?: boolean | null;
  
  paramsValid?: boolean;
  
  disabledReason?: ExecuteDisabledReason;
  
  disabled?: boolean;
  testId?: string;
  showCloudBadge?: boolean;
  
  disableScopeHints?: boolean;
}

export interface ReviewStepConfig<TParams = unknown> {
  protectionSummary?: string | null;
  isVisible: boolean;
  operation: ToolOperationHook<TParams>;
  title: string;
  onFileClick?: (file: File) => void;
  onUndo?: () => void;
  
  notice?: React.ReactNode;
  testId?: string;
}

export interface TitleConfig extends ToolWorkflowTitleProps {}

export interface ToolFlowConfig<TParams = unknown> {
  title?: TitleConfig;
  files: FilesStepConfig;
  steps: MiddleStepConfig[];
  
  preview?: React.ReactNode;
  executeButton?: ExecuteButtonConfig;
  
  belowExecuteButton?: React.ReactNode;
  review: ReviewStepConfig<TParams>;
  forceStepNumbers?: boolean;
}

export function createToolFlow<TParams = unknown>(
  config: ToolFlowConfig<TParams>,
) {
  const steps = createToolSteps();

  return (
    <Stack gap="sm" p="sm">
      <ToolFileEligibility
        files={
          config.files.isVisible === false || config.review.isVisible
            ? null
            : config.files.selectedFiles
        }
      />
      {/* <Stack gap="sm" p="sm" h="100%" w="100%" style={{ overflow: 'auto' }}> */}
      <ToolStepProvider forceStepNumbers={config.forceStepNumbers}>
        {config.title && <ToolWorkflowTitle {...config.title} />}

        {/* Files Step */}
        {config.files.isVisible !== false &&
          steps.createFilesStep({
            selectedFiles: config.files.selectedFiles,
            isCollapsed: config.files.isCollapsed,
            minFiles: config.files.minFiles,
            onCollapsedClick: config.files.onCollapsedClick,
            showUnavailableFiles: !config.review.isVisible,
          })}

        {/* Middle Steps */}
        {config.steps.map((stepConfig) =>
          steps.create(
            stepConfig.title,
            {
              isVisible: stepConfig.isVisible,
              isCollapsed: stepConfig.isCollapsed,
              onCollapsedClick: stepConfig.onCollapsedClick,
              tooltip: stepConfig.tooltip,
            },
            stepConfig.content,
          ),
        )}

        {/* Preview (outside steps, above execute button).
            Hide when review is visible or when no files are selected. */}
        {!config.review.isVisible &&
          (config.files.selectedFiles?.length ?? 0) > 0 &&
          config.preview}

        {/* Execute Button */}
        {config.executeButton &&
          config.executeButton.isVisible !== false &&
          (() => {
            const eb = config.executeButton;
            const hasFiles =
              (config.files.selectedFiles?.length ?? 0) >=
              (config.files.minFiles ?? 1);
            
            const effectiveDisabledReason: ExecuteDisabledReason =
              eb.disabledReason !== undefined
                ? eb.disabledReason
                : eb.endpointEnabled === false
                  ? "endpointUnavailable"
                  : !hasFiles
                    ? "noFiles"
                    : eb.paramsValid === false
                      ? "invalidParams"
                      : null;

            return (
              <div
                className={
                  config.review.isVisible ? undefined : classes.executeFooter
                }
              >
                <ScopedOperationButton
                  selectedFiles={config.files.selectedFiles ?? []}
                  disableScopeHints={eb.disableScopeHints}
                  onClick={eb.onClick}
                  isLoading={config.review.operation.isLoading}
                  disabled={eb.disabled}
                  disabledReason={effectiveDisabledReason}
                  loadingText={eb.loadingText}
                  submitText={eb.text}
                  showCloudBadge={
                    eb.showCloudBadge ??
                    config.review.operation.willUseCloud ??
                    false
                  }
                  data-testid={eb.testId}
                  data-tour="run-button"
                />
                {config.belowExecuteButton}
              </div>
            );
          })()}

        {!config.review.isVisible && config.review.operation.errorMessage && (
          <Text role="alert" size="sm" c="var(--c-danger)">
            {config.review.operation.errorMessage}
          </Text>
        )}

        {/* Review Step */}
        {config.review.isVisible && (
          <PdfProtectionResult
            files={config.review.operation.files}
            summary={config.review.protectionSummary}
          />
        )}
        {steps.createReviewStep({
          isVisible: config.review.isVisible,
          operation: config.review.operation,
          title: config.review.title,
          onFileClick: config.review.onFileClick,
          onUndo: config.review.onUndo,
          notice: config.review.notice,
        })}
      </ToolStepProvider>
    </Stack>
  );
}
