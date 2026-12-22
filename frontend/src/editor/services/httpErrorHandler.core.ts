
import { alert } from "@editor/components/toast";
import {
  broadcastErroredFiles,
  extractErrorFileIds,
  normalizeAxiosErrorData,
} from "@editor/services/errorUtils";
import { showSpecialErrorToast } from "@editor/services/specialErrorToasts";
import axios from "axios";
import {
  clampText,
  extractAxiosErrorMessage,
} from "@editor/services/httpErrorUtils";

const recentSpecialByEndpoint: Record<string, number> = {};
const SPECIAL_SUPPRESS_MS = 1500;

export async function handleHttpError(error: unknown): Promise<boolean> {
  const axiosError = axios.isAxiosError(error) ? error : undefined;
  const skipAuthRedirect = axiosError?.config?.skipAuthRedirect === true;
  
  if (axiosError?.config?.suppressErrorToast === true) {
    return false; 
  }

  const status: number | undefined = axiosError?.response?.status;
  if (status === 401) {
    const pathname = window.location.pathname;
    const isAuthPage =
      pathname.includes("/login") ||
      pathname.includes("/signup") ||
      pathname.includes("/auth/") ||
      pathname.includes("/invite/");

    try {
      localStorage.removeItem("hvh_jwt");
    } catch {
      // ignore storage access failures
    }

    if (isAuthPage || skipAuthRedirect) {
      console.debug("[httpErrorHandler] Suppressing 401 toast:", pathname);
      return true;
    }

    return true;
  }

  const raw = axiosError?.response?.data;
  let normalized: unknown = raw;
  try {
    normalized = await normalizeAxiosErrorData(raw);
  } catch (e) {
    console.debug("normalizeAxiosErrorData", e);
  }

  const { title, body } = extractAxiosErrorMessage(
    axiosError?.response
      ? {
          ...axiosError,
          response: { ...axiosError.response, data: normalized },
        }
      : error,
  );

  try {
    const ids = extractErrorFileIds(normalized);
    if (ids && ids.length > 0) {
      broadcastErroredFiles(ids);
    }
  } catch (e) {
    console.debug("extractErrorFileIds", e);
  }

  const url: string | undefined = axiosError?.config?.url;
  const now = Date.now();
  const isSpecial =
    status === 422 ||
    status === 409 || 
    /Failed files:/.test(body) ||
    /invalid\/corrupted file\(s\)/i.test(body);

  if (isSpecial && url) {
    recentSpecialByEndpoint[url] = now;
  }
  if (!isSpecial && url) {
    const last = recentSpecialByEndpoint[url] || 0;
    if (now - last < SPECIAL_SUPPRESS_MS) {
      return true; 
    }
  }

  let rawString: string | undefined;
  try {
    rawString =
      typeof normalized === "string" ? normalized : JSON.stringify(normalized);
  } catch (e) {
    console.debug("extractErrorFileIds", e);
  }

  const handled = showSpecialErrorToast(rawString, { status });
  if (!handled) {
    const displayBody = clampText(body);
    alert({
      alertType: "error",
      title,
      body: displayBody,
      expandable: true,
      isPersistentPopup: false,
    });
  }

  return false; 
}
