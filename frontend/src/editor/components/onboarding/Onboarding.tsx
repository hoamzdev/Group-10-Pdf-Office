import { useEffect, useMemo, useCallback, useState, useRef } from "react";
import { type StepType } from "@reactour/tour";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";
import { TEAM_CHECKOUT_PATH } from "@editor/routes/teamCheckoutLink";
import { isAuthRoute } from "@editor/constants/routes";
import { dispatchTourState } from "@editor/constants/events";
import { useOnboardingOrchestrator } from "@editor/components/onboarding/orchestrator/useOnboardingOrchestrator";
import { useBypassOnboarding } from "@editor/components/onboarding/useBypassOnboarding";
import OnboardingTour, {
  type AdvanceArgs,
  type CloseArgs,
} from "@editor/components/onboarding/OnboardingTour";
import OnboardingModalSlide from "@editor/components/onboarding/OnboardingModalSlide";
import {
  useServerLicenseRequest,
  useTourRequest,
} from "@editor/components/onboarding/useOnboardingEffects";
import { useOnboardingDownload } from "@editor/components/onboarding/useOnboardingDownload";
import {
  SLIDE_DEFINITIONS,
  type ButtonAction,
} from "@editor/components/onboarding/onboardingFlowConfig";
import ToolPanelModePrompt from "@editor/components/tools/ToolPanelModePrompt";
import { useTourOrchestration } from "@editor/contexts/TourOrchestrationContext";
import { getTourSteps } from "@editor/components/onboarding/tourRegistry";
import { useFilesModalContext } from "@editor/contexts/FilesModalContext";
import { useServerExperience } from "@editor/hooks/useServerExperience";
import "@editor/components/onboarding/OnboardingTour.css";

export default function Onboarding() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const bypassOnboarding = useBypassOnboarding();
  const { state, actions } = useOnboardingOrchestrator();
  const serverExperience = useServerExperience();
  const onAuthRoute = isAuthRoute(location.pathname);
  const { currentStep, isActive, isLoading, runtimeState, activeFlow } = state;

  const { osInfo, osOptions, setSelectedDownloadUrl, handleDownloadSelected } =
    useOnboardingDownload();
  const { showLicenseSlide, closeLicenseSlide } = useServerLicenseRequest();
  const {
    tourRequested: externalTourRequested,
    requestedTourType,
    clearTourRequest,
  } = useTourRequest();
  const handleRoleSelect = useCallback(
    (role: "admin" | "user" | null) => {
      actions.updateRuntimeState({ selectedRole: role });
      serverExperience.setSelfReportedAdmin(role === "admin");
    },
    [actions, serverExperience],
  );

  const handleButtonAction = useCallback(
    async (action: ButtonAction) => {
      switch (action) {
        case "next":
        case "complete-close":
          actions.complete();
          break;
        case "prev":
          actions.prev();
          break;
        case "close":
          actions.skip();
          break;
        case "download-selected":
          handleDownloadSelected();
          actions.complete();
          break;
        case "security-next":
          if (!runtimeState.selectedRole) return;
          if (runtimeState.selectedRole !== "admin") {
            actions.updateRuntimeState({ tourType: "whatsnew" });
            setIsTourOpen(true);
          }
          actions.complete();
          break;
        case "launch-admin":
        case "launch-tools":
        case "launch-auto":
          actions.updateRuntimeState({ tourType: "whatsnew" });
          setIsTourOpen(true);
          break;
        case "open-processor":
          actions.complete();
          navigate("/portal");
          break;
        case "skip-to-license":
          actions.complete();
          break;
        case "skip-tour":
          actions.complete();
          break;
        case "see-plans":
          actions.complete();
          navigate("/settings/billing");
          break;
      }
    },
    [
      actions,
      handleDownloadSelected,
      navigate,
      runtimeState.selectedRole,
    ],
  );

  const isRTL =
    typeof document !== "undefined"
      ? document.documentElement.dir === "rtl"
      : false;
  const [isTourOpen, setIsTourOpen] = useState(false);

  useEffect(() => dispatchTourState(isTourOpen), [isTourOpen]);

  const { openFilesModal, closeFilesModal } = useFilesModalContext();
  const tourOrch = useTourOrchestration();

  const tourSteps = useMemo<StepType[]>(
    () =>
      getTourSteps(runtimeState.tourType, {
        t,
        workbench: tourOrch,
        openFilesModal,
        closeFilesModal,
        openSettingsHelpSection: () => navigate("/settings/help"),
      }),
    [
      runtimeState.tourType,
      t,
      tourOrch,
      openFilesModal,
      closeFilesModal,
      navigate,
    ],
  );

  useEffect(() => {
    if (externalTourRequested) {
      actions.updateRuntimeState({ tourType: requestedTourType });
      setIsTourOpen(true);
      clearTourRequest();
    }
  }, [externalTourRequested, requestedTourType, actions, clearTourRequest]);

  const finishTour = useCallback(() => {
    setIsTourOpen(false);
    tourOrch.restoreWorkbenchState();
    
    actions.complete();
  }, [actions, tourOrch]);

  const handleAdvanceTour = useCallback(
    (args: AdvanceArgs) => {
      const {
        setCurrentStep,
        currentStep: tourCurrentStep,
        steps,
        setIsOpen,
      } = args;
      if (steps && tourCurrentStep === steps.length - 1) {
        setIsOpen(false);
        finishTour();
      } else if (steps) {
        setCurrentStep((s) => (s === steps.length - 1 ? 0 : s + 1));
      }
    },
    [finishTour],
  );

  const handleCloseTour = useCallback(
    (args: CloseArgs) => {
      args.setIsOpen(false);
      finishTour();
    },
    [finishTour],
  );

  const currentSlideDefinition = useMemo(() => {
    if (
      !currentStep ||
      currentStep.type !== "modal-slide" ||
      !currentStep.slideId
    ) {
      return null;
    }
    return SLIDE_DEFINITIONS[currentStep.slideId];
  }, [currentStep]);

  const currentSlideContent = useMemo(() => {
    if (!currentSlideDefinition) return null;
    return currentSlideDefinition.createSlide({
      osLabel: osInfo.label,
      osUrl: osInfo.url,
      osOptions,
      onDownloadUrlChange: setSelectedDownloadUrl,
      selectedRole: runtimeState.selectedRole,
      onRoleSelect: handleRoleSelect,
      licenseNotice: runtimeState.licenseNotice,
      loginEnabled: serverExperience.loginEnabled,
      firstLoginUsername: runtimeState.firstLoginUsername,
      usingDefaultCredentials: runtimeState.usingDefaultCredentials,
    });
  }, [
    currentSlideDefinition,
    osInfo,
    osOptions,
    runtimeState.selectedRole,
    runtimeState.licenseNotice,
    handleRoleSelect,
    serverExperience.loginEnabled,
    setSelectedDownloadUrl,
    runtimeState.firstLoginUsername,
  ]);

  const modalSlideCount = useMemo(() => {
    return activeFlow.filter((step) => step.type === "modal-slide").length;
  }, [activeFlow]);

  const currentModalSlideIndex = useMemo(() => {
    if (!currentStep || currentStep.type !== "modal-slide") return 0;
    const modalSlides = activeFlow.filter(
      (step) => step.type === "modal-slide",
    );
    return modalSlides.findIndex((step) => step.id === currentStep.id);
  }, [activeFlow, currentStep]);

  const onboardingLicenseRequested =
    isActive && currentStep?.id === "server-license";
  const handledLicenseRequest = useRef(false);
  useEffect(() => {
    const requested = showLicenseSlide || onboardingLicenseRequested;
    if (!requested) {
      handledLicenseRequest.current = false;
      return;
    }
    if (bypassOnboarding || onAuthRoute || handledLicenseRequest.current)
      return;
    handledLicenseRequest.current = true;
    if (showLicenseSlide) closeLicenseSlide();
    else actions.complete();
    if (
      serverExperience.effectiveIsAdmin &&
      !serverExperience.hasPaidLicense &&
      serverExperience.overFreeTierLimit === true
    ) {
      navigate(TEAM_CHECKOUT_PATH);
    }
  }, [
    showLicenseSlide,
    onboardingLicenseRequested,
    bypassOnboarding,
    onAuthRoute,
    closeLicenseSlide,
    actions,
    navigate,
    serverExperience.effectiveIsAdmin,
    serverExperience.hasPaidLicense,
    serverExperience.overFreeTierLimit,
  ]);

  if (bypassOnboarding) {
    return null;
  }

  if (onAuthRoute) {
    return null;
  }

  if (showLicenseSlide || onboardingLicenseRequested) return null;

  const tourComponent = (
    <OnboardingTour
      isOpen={isTourOpen}
      tourSteps={tourSteps}
      tourType={runtimeState.tourType}
      isRTL={isRTL}
      t={t}
      onAdvance={handleAdvanceTour}
      onClose={handleCloseTour}
    />
  );

  if (isLoading || !isActive || !currentStep) {
    return tourComponent;
  }

  if (isTourOpen) {
    return tourComponent;
  }

  switch (currentStep.type) {
    case "tool-prompt":
      return (
        <ToolPanelModePrompt forceOpen={true} onComplete={actions.complete} />
      );

    case "modal-slide":
      if (!currentSlideDefinition || !currentSlideContent) return null;
      return (
        <OnboardingModalSlide
          slideDefinition={currentSlideDefinition}
          slideContent={currentSlideContent}
          runtimeState={runtimeState}
          modalSlideCount={modalSlideCount}
          currentModalSlideIndex={currentModalSlideIndex}
          onSkip={actions.skip}
          onAction={handleButtonAction}
          allowDismiss={currentStep.allowDismiss}
        />
      );

    default:
      return null;
  }
}
