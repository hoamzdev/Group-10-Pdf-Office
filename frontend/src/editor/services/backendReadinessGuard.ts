import i18n from "@editor/i18n";
import { alert } from "@editor/components/toast";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { operationRouter } from "@editor/services/operationRouter";
import { connectionModeService } from "@editor/services/connectionModeService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";

const BACKEND_TOAST_COOLDOWN_MS = 4000;
let lastBackendToast = 0;

export async function ensureBackendReady(endpoint?: string): Promise<boolean> {
  
  if (endpoint) {
    const skipCheck =
      await operationRouter.shouldSkipBackendReadyCheck(endpoint);
    if (skipCheck) {
      console.debug(
        "[backendReadinessGuard] Skipping backend ready check (SaaS routing)",
      );
      return true;
    }
  }

  const mode = await connectionModeService.getCurrentMode();
  if (mode === "selfhosted") {
    let { status } = selfHostedServerMonitor.getSnapshot();

    if (status === "checking") {
      await Promise.race([
        selfHostedServerMonitor.checkNow(),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
      status = selfHostedServerMonitor.getSnapshot().status;
    }

    if (status === "offline") {

      return !!tauriBackendService.getBackendUrl();
    }
    
    return true;
  }

  if (tauriBackendService.isOnline) {
    return true;
  }

  await tauriBackendService.checkBackendHealth();
  if (tauriBackendService.isOnline) {
    return true;
  }

  const now = Date.now();
  if (now - lastBackendToast > BACKEND_TOAST_COOLDOWN_MS) {
    lastBackendToast = now;
    alert({
      alertType: "error",
      title: i18n.t("backendHealth.offline", "Backend Offline"),
      body: i18n.t("backendHealth.checking", "Checking backend status..."),
      isPersistentPopup: false,
    });
  }

  return false;
}
