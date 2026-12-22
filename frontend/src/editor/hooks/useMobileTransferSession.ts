import { useCallback, useEffect, useRef, useState } from "react";
import { BASE_PATH } from "@editor/constants/app";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { buildMobileRouteUrl } from "@editor/utils/mobileScannerUrl";
import apiClient from "@editor/services/apiClient";

interface MobileScannerFile {
  filename: string;
  contentType?: string;
}

function generateSessionId(): string {
  
  const cryptoObj = typeof crypto !== "undefined" ? crypto : window.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);

    bytes[6] = (bytes[6] & 0x0f) | 0x40; 
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  throw new Error(
    "Web Crypto API not available. Cannot generate secure session ID.",
  );
}

export interface MobileTransferSessionInfo {
  sessionId: string;
  createdAt: number;
  expiresAt: number;
  timeoutMs: number;
}

interface UseMobileTransferSessionParams {
  
  active: boolean;
  
  routePath: string;
  
  onFileReceived: (file: File) => void | Promise<void>;
  
  sessionCreateErrorMessage: string;
  
  pollingErrorMessage: string;
}

export function useMobileTransferSession({
  active,
  routePath,
  onFileReceived,
  sessionCreateErrorMessage,
  pollingErrorMessage,
}: UseMobileTransferSessionParams) {
  const { config } = useAppConfig();
  const [sessionId, setSessionId] = useState(() => generateSessionId());
  const [sessionInfo, setSessionInfo] =
    useState<MobileTransferSessionInfo | null>(null);
  const [filesReceived, setFilesReceived] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [showExpiryWarning, setShowExpiryWarning] = useState(false);
  const pollIntervalRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const processedFiles = useRef<Set<string>>(new Set());

  const pollInFlight = useRef<string | null>(null);

  const configuredUrl =
    localStorage.getItem("server_url") ||
    (import.meta.env.DEV ? "" : config?.frontendUrl || "");
  const mobileUrl = buildMobileRouteUrl({
    configuredUrl,
    sessionId,
    origin: window.location.origin,
    basePath: BASE_PATH,
    routePath,
  });

  const createSession = useCallback(
    async (newSessionId: string) => {
      try {
        const response = await apiClient.post<MobileTransferSessionInfo>(
          `/api/v1/mobile-scanner/create-session/${newSessionId}`,
          undefined,
          { responseType: "json" },
        );

        if (!response.status || response.status !== 200) {
          throw new Error("Failed to create session");
        }

        setSessionInfo(response.data);
        setError(null);
      } catch (err) {
        console.error("[useMobileTransferSession] create failed:", err);
        setError(sessionCreateErrorMessage);
      }
    },
    [sessionCreateErrorMessage],
  );

  const regenerateSession = useCallback(() => {
    const newSessionId = generateSessionId();
    setSessionId(newSessionId);
    setShowExpiryWarning(false);
    setFilesReceived(0);
    processedFiles.current.clear();
    createSession(newSessionId);
  }, [createSession]);

  const pollForFiles = useCallback(async () => {
    if (!active || pollInFlight.current === sessionId) return;
    pollInFlight.current = sessionId;

    try {
      
      const response = await apiClient.get(
        `/api/v1/mobile-scanner/files/${sessionId}`,
        { timeout: 30_000 },
      );
      if (!response.status || response.status !== 200) {
        throw new Error("Failed to check for files");
      }

      const files = response.data.files || [];

      const newFiles = files.filter(
        (f: MobileScannerFile) => !processedFiles.current.has(f.filename),
      );
      if (newFiles.length === 0) return;

      for (const fileMetadata of newFiles) {
        try {
          const downloadResponse = await apiClient.get(
            `/api/v1/mobile-scanner/download/${sessionId}/${fileMetadata.filename}`,
            { responseType: "blob", timeout: 300_000 },
          );

          if (downloadResponse.status === 200) {
            const file = new File(
              [downloadResponse.data],
              fileMetadata.filename,
              { type: fileMetadata.contentType || "image/jpeg" },
            );
            processedFiles.current.add(fileMetadata.filename);
            setFilesReceived((prev) => prev + 1);
            await onFileReceived(file);
          }
        } catch (err) {
          console.error(
            "[useMobileTransferSession] download failed:",
            fileMetadata.filename,
            err,
          );
        }
      }
    } catch (err) {
      console.error("[useMobileTransferSession] polling failed:", err);
      setError(pollingErrorMessage);
    } finally {
      if (pollInFlight.current === sessionId) pollInFlight.current = null;
    }
  }, [active, sessionId, onFileReceived, pollingErrorMessage]);

  useEffect(() => {
    if (!active) return;

    createSession(sessionId);
    setFilesReceived(0);
    setError(null);
    setShowExpiryWarning(false);
    processedFiles.current.clear();

    return () => {
      apiClient
        .delete(`/api/v1/mobile-scanner/session/${sessionId}`)
        .catch((err) =>
          console.warn("[useMobileTransferSession] cleanup failed:", err),
        );
    };
  }, [active, sessionId, createSession]);

  useEffect(() => {
    if (active && sessionInfo) {
      pollIntervalRef.current = window.setInterval(pollForFiles, 2000);
      pollForFiles();
    } else if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [active, sessionInfo, pollForFiles]);

  useEffect(() => {
    if (!active || !sessionInfo) return;

    const updateTimer = () => {
      const now = Date.now();
      const remaining = sessionInfo.expiresAt - now;

      if (remaining <= 0) {
        setShowExpiryWarning(false);
        regenerateSession();
      } else if (remaining <= 60000 && !showExpiryWarning) {
        setShowExpiryWarning(true);
      }

      setTimeRemaining(Math.max(0, remaining));
    };

    updateTimer();
    timerIntervalRef.current = window.setInterval(updateTimer, 1000);

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [active, sessionInfo, showExpiryWarning, regenerateSession]);

  return {
    
    mobileUrl,
    sessionInfo,
    
    filesReceived,
    error,
    
    timeRemaining,
    
    showExpiryWarning,
    regenerateSession,
  };
}
