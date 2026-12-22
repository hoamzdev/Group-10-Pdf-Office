import type { StepType } from "@reactour/tour";
import type { TFunction } from "i18next";
import type { useTourOrchestration } from "@editor/contexts/TourOrchestrationContext";
import { createUserStepsConfig } from "@editor/components/onboarding/userStepsConfig";
import { createWhatsNewStepsConfig } from "@editor/components/onboarding/whatsNewStepsConfig";

type WorkbenchTourActions = ReturnType<typeof useTourOrchestration>;

export interface TourBuildContext {
  t: TFunction;
  workbench: WorkbenchTourActions;
  openFilesModal: () => void;
  closeFilesModal: () => void;
  openSettingsHelpSection: () => void;
}

export interface TourDefinition {
  id: string;
  build: (ctx: TourBuildContext) => StepType[];
}

export const TOUR_REGISTRY: Record<string, TourDefinition> = {
  tools: {
    id: "tools",
    build: ({
      t,
      workbench,
      openFilesModal,
      closeFilesModal,
      openSettingsHelpSection,
    }) =>
      Object.values(
        createUserStepsConfig({
          t,
          actions: {
            saveWorkbenchState: workbench.saveWorkbenchState,
            closeFilesModal,
            backToAllTools: workbench.backToAllTools,
            selectCropTool: workbench.selectCropTool,
            loadSampleFile: workbench.loadSampleFile,
            switchToActiveFiles: workbench.switchToActiveFiles,
            pinFile: workbench.pinFile,
            revealFileCardHoverMenu: workbench.revealFileCardHoverMenu,
            modifyCropSettings: workbench.modifyCropSettings,
            executeTool: workbench.executeTool,
            openFilesModal,
            openSettingsHelpSection,
          },
        }),
      ),
  },
  whatsnew: {
    id: "whatsnew",
    build: ({ t, workbench, openFilesModal, closeFilesModal }) =>
      Object.values(
        createWhatsNewStepsConfig({
          t,
          actions: {
            saveWorkbenchState: workbench.saveWorkbenchState,
            closeFilesModal,
            backToAllTools: workbench.backToAllTools,
            openFilesModal,
            loadSampleFile: workbench.loadSampleFile,
            switchToViewer: workbench.switchToViewer,
            switchToPageEditor: workbench.switchToPageEditor,
            switchToActiveFiles: workbench.switchToActiveFiles,
          },
        }),
      ),
  },
};

export const DEFAULT_TOUR_TYPE = "whatsnew";

export function getTourSteps(
  tourType: string,
  ctx: TourBuildContext,
): StepType[] {
  const definition =
    TOUR_REGISTRY[tourType] ?? TOUR_REGISTRY[DEFAULT_TOUR_TYPE];
  return definition.build(ctx);
}
