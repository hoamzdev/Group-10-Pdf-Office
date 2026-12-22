import { Suspense, lazy } from "react";
import { useLocation } from "react-router-dom";
import HomePage from "@editor/pages/HomePage";
import { LoadingFallback } from "@editor/components/shared/LoadingFallback";
import { stripBasePath } from "@editor/constants/app";
import { StartupPrompts } from "@editor/components/startup/StartupPrompts";
import { useServerSetupPending } from "@editor/components/startup/ServerSetupGate";
import { usePdfEngineWarmUp } from "@editor/hooks/usePdfEngineWarmUp";

const SettingsPage = lazy(() => import("@editor/pages/SettingsPage"));

function AppContent() {
  const { pathname } = useLocation();
  const path = stripBasePath(pathname);

  if (path.startsWith("/settings")) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <SettingsPage />
      </Suspense>
    );
  }

  return <HomePage />;
}

export function AppRoot() {
  usePdfEngineWarmUp();

  const setupPending = useServerSetupPending();
  return (
    <>
      <StartupPrompts />
      {!setupPending && <AppContent />}
    </>
  );
}
