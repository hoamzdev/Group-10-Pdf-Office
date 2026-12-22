import { isAxiosError } from "axios";
import { handleHttpError as coreHandleHttpError } from "@editor/services/httpErrorHandler.core";
import { alert } from "@editor/components/toast";
import i18n from "@editor/i18n";

export async function handleHttpError(error: unknown): Promise<boolean> {
  const status = isAxiosError(error) ? error.response?.status : undefined;

  if (status === 401) {
    if (isAxiosError(error) && error.config?.suppressErrorToast) return false;
    alert({
      alertType: "error",
      title: i18n.t(
        "settings.connection.authUnsupported",
        "The configured API requires authentication. Connect to the account-free PDF API.",
      ),
      isPersistentPopup: false,
    });
    return true;
  }

  if (isAxiosError(error) && error.config?.suppressErrorToast === true) {
    return false;
  }

  if (status === 403) {
    alert({
      alertType: "error",
      title: i18n.t("auth.accessDenied", "Access Denied"),
      body: i18n.t(
        "auth.insufficientPermissions",
        "You do not have permission to perform this action.",
      ),
      isPersistentPopup: false,
    });
    return true;
  }

  return coreHandleHttpError(error);
}
