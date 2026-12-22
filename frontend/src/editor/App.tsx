import { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AppProviders } from "@editor/components/AppProviders";
import { PlatformProviders } from "@editor/components/PlatformProviders";
import { AppLayout } from "@editor/components/AppLayout";
import { LoadingFallback } from "@editor/components/shared/LoadingFallback";
import { AppFrame } from "@editor/components/layout/AppFrame";

const Landing = lazy(() => import("@editor/routes/Landing"));
const Onboarding = lazy(
  () => import("@editor/components/onboarding/Onboarding"),
);

import "@editor/styles/tailwind.css";
import "@editor/styles/index.css";

import "@editor/utils/fileIdSafety";

function MainRoutes() {
  return (
    <Routes>
      {/* Retired app-account links return directly to the editor. */}
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="/auth/callback" element={<Navigate to="/" replace />} />
      {/* Public editor and tool routes. */}
      <Route path="/*" element={<Landing />} />
    </Routes>
  );
}

function MainApp() {
  return (
    <AppProviders>
      <AppLayout>
        <MainRoutes />
        <Onboarding />
      </AppLayout>
    </AppProviders>
  );
}

export default function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Routes>
        <Route
          element={
            <PlatformProviders>
              <AppFrame />
            </PlatformProviders>
          }
        >
          <Route path="*" element={<MainApp />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
