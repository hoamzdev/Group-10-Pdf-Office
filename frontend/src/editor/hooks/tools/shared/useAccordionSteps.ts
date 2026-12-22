import { useState, useCallback, useMemo, useEffect } from "react";

export interface AccordionStateConditions {
  
  hasFiles?: boolean;
  
  hasResults?: boolean;
  
  disabled?: boolean;
}

export interface UseAccordionStepsConfig<T extends string | number | symbol> {
  
  noneValue: T;
  
  initialStep: T;
  
  stateConditions?: AccordionStateConditions;
  
  afterResults?: () => void;
}

export interface AccordionStepsAPI<T extends string | number | symbol> {
  
  currentStep: T;
  
  getCollapsedState: (step: T) => boolean;
  
  handleStepToggle: (step: T) => void;
  
  setOpenStep: (step: T) => void;
  
  closeAllSteps: () => void;
}

export function useAccordionSteps<T extends string | number | symbol>(
  config: UseAccordionStepsConfig<T>,
): AccordionStepsAPI<T> {
  const { initialStep, stateConditions, noneValue } = config;

  const [openStep, setOpenStep] = useState<T>(initialStep);

  const shouldCollapseAll = useMemo(() => {
    if (!stateConditions) {
      return false;
    }

    return (
      stateConditions.hasFiles === false ||
      stateConditions.hasResults === true ||
      stateConditions.disabled === true
    );
  }, [stateConditions]);

  const getCollapsedState = useCallback(
    (step: T): boolean => {
      if (shouldCollapseAll) {
        return true;
      } else {
        return openStep !== step;
      }
    },
    [openStep, shouldCollapseAll],
  );

  const handleStepToggle = useCallback(
    (step: T) => {
      if (stateConditions?.hasResults) {
        config.afterResults?.();
      }

      if (shouldCollapseAll) {
        return;
      }

      setOpenStep((currentStep) => {
        if (currentStep === step) {
          
          return noneValue;
        } else {
          
          return step;
        }
      });
    },
    [
      shouldCollapseAll,
      noneValue,
      stateConditions?.hasResults,
      config.afterResults,
    ],
  );

  const closeAllSteps = useCallback(() => {
    setOpenStep(noneValue);
  }, [noneValue]);

  useEffect(() => {
    if (stateConditions?.hasResults) {
      setOpenStep(initialStep);
    }
  }, [stateConditions?.hasResults, initialStep]);

  return {
    currentStep: shouldCollapseAll ? noneValue : openStep,
    getCollapsedState,
    handleStepToggle,
    setOpenStep,
    closeAllSteps,
  };
}
