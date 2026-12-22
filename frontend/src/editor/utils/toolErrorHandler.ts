

import axios from "axios";
import { normalizeAxiosErrorData } from "@editor/services/errorUtils";
import i18n from "i18next";

export function isSignupRequiredError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const response = (
    error as { response?: { status?: number; data?: { error?: string } } }
  ).response;
  return response?.status === 401 && response.data?.error === "SIGNUP_REQUIRED";
}

export function isUnauthorizedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (
    (error as { response?: { status?: number } }).response?.status === 401
  );
}

export const extractErrorMessage = (error: unknown): string => {
  if (
    axios.isAxiosError(error) &&
    typeof error.response?.data === "string" &&
    error.response.data.length > 0
  ) {
    return error.response.data;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return i18n.t(
    "error.requestFallback",
    "There was an error processing your request.",
  );
};

export const createStandardErrorHandler = (fallbackMessage: string) => {
  return (error: unknown): string => {
    if (
      axios.isAxiosError(error) &&
      typeof error.response?.data === "string" &&
      error.response.data.length > 0
    ) {
      return error.response.data;
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return fallbackMessage;
  };
};

export const handle422Error = async (
  error: unknown,
  markFileError: (fileId: string) => void,
): Promise<boolean> => {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) {
    return false;
  }

  const payload = error.response?.data;
  let parsed: unknown = payload;

  if (typeof payload === "string") {
    try {
      parsed = JSON.parse(payload);
    } catch {
      parsed = payload;
    }
  } else if (payload && typeof (payload as Blob).text === "function") {
    const text = await (payload as Blob).text();
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  let ids: string[] | undefined = Array.isArray(
    (parsed as { errorFileIds?: unknown })?.errorFileIds,
  )
    ? (parsed as { errorFileIds: string[] }).errorFileIds
    : undefined;

  if (!ids && typeof parsed === "string") {
    const match = parsed.match(
      /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g,
    );
    if (match && match.length > 0) ids = Array.from(new Set(match));
  }

  if (ids && ids.length > 0) {
    for (const id of ids) {
      try {
        markFileError(id);
      } catch (_e) {
        void _e;
      }
    }
    return true;
  }

  return false;
};

export const handlePasswordError = async (
  error: unknown,
  incorrectPasswordMessage: string,
  fallbackMessage: string,
): Promise<string> => {
  if (error instanceof Error && "code" in error && error.code === 4)
    return incorrectPasswordMessage;
  const axiosError = axios.isAxiosError(error) ? error : undefined;
  const status = axiosError?.response?.status;

  if (status === 500) {
    return incorrectPasswordMessage;
  }
  if (status === 400) {
    const data = axiosError?.response?.data;
    
    const isPasswordError = await (async () => {
      if (data instanceof Blob) {
        try {
          const text = await data.text();
          return text.includes("pdf-password") || text.includes("passworded");
        } catch {
          return false;
        }
      }
      const type = (data as { type?: string })?.type ?? "";
      return type.includes("pdf-password");
    })();
    if (isPasswordError) {
      return incorrectPasswordMessage;
    }
  }

  const normalizedData = await normalizeAxiosErrorData(
    axiosError?.response?.data,
  );
  if (typeof normalizedData === "string" && normalizedData.length > 0) {
    return normalizedData;
  }
  return extractErrorMessage(error) || fallbackMessage;
};
