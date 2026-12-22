import { ReactNode, useEffect } from "react";
import { FileContextProvider } from "@editor/contexts/FileContext";
import { NavigationProvider } from "@editor/contexts/NavigationContext";
import { FilesModalProvider } from "@editor/contexts/FilesModalContext";
import { ToolWorkflowProvider } from "@editor/contexts/ToolWorkflowContext";
import { HotkeyProvider } from "@editor/contexts/HotkeyContext";
import { SidebarProvider } from "@editor/contexts/SidebarContext";
import { usePreferences } from "@editor/contexts/PreferencesContext";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { WorkbenchBarProvider } from "@editor/contexts/WorkbenchBarContext";
import { ViewerProvider } from "@editor/contexts/ViewerContext";
import { SignatureProvider } from "@editor/contexts/SignatureContext";
import { SigningOverlayProvider } from "@editor/contexts/SigningOverlayContext";
import { AnnotationProvider } from "@editor/contexts/AnnotationContext";
import { TourOrchestrationProvider } from "@editor/contexts/TourOrchestrationContext";
import { BannerProvider } from "@editor/contexts/BannerContext";
import ErrorBoundary from "@editor/components/shared/ErrorBoundary";
import { useAppInitialization } from "@editor/hooks/useAppInitialization";
import { useLogoAssets } from "@editor/hooks/useLogoAssets";
import { useManifestUrl } from "@editor/hooks/useManifestUrl";
import { UpdateStartupPopup } from "@editor/components/shared/UpdateStartupPopup";
import { FolderProvider } from "@editor/contexts/FolderContext";
import { WorkbenchSessionPersistence } from "@editor/components/session/WorkbenchSessionPersistence";
import { retireLegacyFolderWorker } from "@editor/services/retireLegacyFolderWorker";
import type { UserPreferences } from "@editor/services/preferencesService";

function AppInitializer() {
  useAppInitialization();
  useEffect(() => {
    void retireLegacyFolderWorker();
  }, []);
  return null;
}

function BrandingAssetManager() {
  const { favicon, logo192 } = useLogoAssets();
  const { manifestHref } = useManifestUrl();

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const setLinkHref = (selector: string, href: string) => {
      const link = document.querySelector<HTMLLinkElement>(selector);
      if (link && link.getAttribute("href") !== href) {
        link.setAttribute("href", href);
      }
    };

    setLinkHref('link[rel="icon"]', favicon);
    setLinkHref('link[rel="shortcut icon"]', favicon);
    setLinkHref('link[rel="apple-touch-icon"]', logo192);
    setLinkHref('link[rel="manifest"]', manifestHref);
  }, [favicon, logo192, manifestHref]);

  return null;
}

export interface AppProvidersProps {
  children: ReactNode;
}

function ServerDefaultsSync() {
  const { config, configFromServer } = useAppConfig();
  const { updateServerDefaults } = usePreferences();

  useEffect(() => {

    if (config && configFromServer) {

      const serverDefaults: Partial<UserPreferences> = {
        hideUnavailableTools: config.defaultHideUnavailableTools ?? false,
        hideUnavailableConversions:
          config.defaultHideUnavailableConversions ?? false,
      };
      if (
        config.defaultToolPanelMode === "sidebar" ||
        config.defaultToolPanelMode === "fullscreen"
      ) {
        serverDefaults.defaultToolPanelMode = config.defaultToolPanelMode;
      }
      if (
        config.defaultStartupView === "tools" ||
        config.defaultStartupView === "read"
      ) {
        serverDefaults.defaultStartupView = config.defaultStartupView;
      }
      updateServerDefaults(serverDefaults);
    }
  }, [config, configFromServer, updateServerDefaults]);

  return null;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <BannerProvider>
        <ServerDefaultsSync />
        {/* Auto-popup on startup when a newer HVH PDF release is available.
              No-ops inside Tauri — the desktop popup handles that flow. */}
        <UpdateStartupPopup />
        <FileContextProvider enableUrlSync={true} enablePersistence={true}>
          <FolderProvider>
            <AppInitializer />
            <BrandingAssetManager />
            <NavigationProvider>
              <FilesModalProvider>
                <ToolWorkflowProvider>
                  <HotkeyProvider>
                    <SidebarProvider>
                      <ViewerProvider>
                        <SignatureProvider>
                          <SigningOverlayProvider>
                            <AnnotationProvider>
                              <WorkbenchBarProvider>
                                <TourOrchestrationProvider>
                                  <WorkbenchSessionPersistence />
                                  {children}
                                </TourOrchestrationProvider>
                              </WorkbenchBarProvider>
                            </AnnotationProvider>
                          </SigningOverlayProvider>
                        </SignatureProvider>
                      </ViewerProvider>
                    </SidebarProvider>
                  </HotkeyProvider>
                </ToolWorkflowProvider>
              </FilesModalProvider>
            </NavigationProvider>
          </FolderProvider>
        </FileContextProvider>
      </BannerProvider>
    </ErrorBoundary>
  );
}
