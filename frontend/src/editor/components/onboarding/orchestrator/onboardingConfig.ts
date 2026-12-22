

export {
  ONBOARDING_STEPS,
  getStepById,
  getStepIndex,
} from "@editor/components/onboarding/orchestrator/onboardingConfig.core";

export type {
  OnboardingStepId,
  OnboardingStepType,
  OnboardingStep,
  OnboardingRuntimeState,
  OnboardingConditionContext,
} from "@editor/components/onboarding/orchestrator/onboardingConfig.core";

import { DEFAULT_RUNTIME_STATE as CORE_DEFAULT_RUNTIME_STATE } from "@editor/components/onboarding/orchestrator/onboardingConfig.core";
import type { OnboardingRuntimeState } from "@editor/components/onboarding/orchestrator/onboardingConfig.core";

export const DEFAULT_RUNTIME_STATE: OnboardingRuntimeState = {
  ...CORE_DEFAULT_RUNTIME_STATE,
  isDesktopApp: true,
};
