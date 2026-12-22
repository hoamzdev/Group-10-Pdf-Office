

import {
  useOnboardingOrchestrator as useCoreOnboardingOrchestrator,
  type UseOnboardingOrchestratorResult,
} from "@editor/components/onboarding/orchestrator/useOnboardingOrchestrator.core";
import { DEFAULT_RUNTIME_STATE } from "@editor/components/onboarding/orchestrator/onboardingConfig";

export type {
  OnboardingOrchestratorState,
  OnboardingOrchestratorActions,
  UseOnboardingOrchestratorResult,
} from "@editor/components/onboarding/orchestrator/useOnboardingOrchestrator.core";

export function useOnboardingOrchestrator(): UseOnboardingOrchestratorResult {
  return useCoreOnboardingOrchestrator({
    defaultRuntimeState: DEFAULT_RUNTIME_STATE,
  });
}
