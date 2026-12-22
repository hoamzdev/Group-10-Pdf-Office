import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMultipleEndpointsEnabled } from "@editor/hooks/useEndpointConfig";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { useGroupSigningEnabled } from "@editor/hooks/useGroupSigningEnabled";
import { getDisabledLabel } from "@editor/components/tools/fullscreen/shared";
import type {
  QuickNavToolReasons,
  QuickNavEntryId,
} from "@editor/contexts/QuickNavHostContext";
import type { ToolId } from "@editor/types/toolId";

const ENTRY_ENDPOINTS = {
  sign: ["sign"],
} satisfies Partial<Record<ToolId, string[]>>;

const ENDPOINT_ENTRIES = Object.keys(
  ENTRY_ENDPOINTS,
) as (keyof typeof ENTRY_ENDPOINTS)[];

type EndpointCause = "missingDependency" | "disabledByAdmin";

type Cause = EndpointCause | "groupSigningOff" | "signInRequired";
type Causes = Partial<Record<QuickNavEntryId, Cause>>;
const CAUSES: Cause[] = [
  "missingDependency",
  "disabledByAdmin",
  "groupSigningOff",
];

const STORAGE_KEY = "hvh.quickNav.toolCauses";

function readRemembered(): Causes | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const known = Object.entries(parsed as Record<string, unknown>).filter(
      ([, cause]) => CAUSES.includes(cause as Cause),
    ) as [QuickNavEntryId, Cause][];
    return Object.fromEntries(known);
  } catch {
    return null;
  }
}

function remember(causes: Causes): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(causes));
  } catch {
    // Won't survive the next reload.
  }
}

function causesFor(
  endpointStatus: Record<string, boolean>,
  endpointDetails: Record<string, { reason?: string | null }>,
): Causes {
  const causes: Causes = {};
  for (const entry of ENDPOINT_ENTRIES) {
    const off = ENTRY_ENDPOINTS[entry].filter(
      (name) => endpointStatus[name] === false,
    );
    if (off.length === 0) continue;
    causes[entry] = off.some(
      (name) => endpointDetails[name]?.reason === "DEPENDENCY",
    )
      ? "missingDependency"
      : "disabledByAdmin";
  }
  return causes;
}

export function useQuickNavToolReasons(): QuickNavToolReasons | null {
  const { t } = useTranslation();
  const endpoints = useMemo(() => Object.values(ENTRY_ENDPOINTS).flat(), []);
  const { endpointStatus, endpointDetails, loading } =
    useMultipleEndpointsEnabled(endpoints);

  const [remembered] = useState(readRemembered);

  const { loading: configLoading } = useAppConfig();
  const groupSigningEnabled = useGroupSigningEnabled();
  const isAnonymous = false;

  const live = useMemo(() => {
    
    if (loading || configLoading) return null;
    const causes = causesFor(endpointStatus, endpointDetails);
    if (!groupSigningEnabled) {
      causes.sharedSign = isAnonymous ? "signInRequired" : "groupSigningOff";
    }
    return causes;
  }, [
    loading,
    configLoading,
    endpointStatus,
    endpointDetails,
    groupSigningEnabled,
    isAnonymous,
  ]);

  const liveKey = live ? JSON.stringify(live) : null;
  useEffect(() => {
    if (liveKey) remember(JSON.parse(liveKey) as Causes);
  }, [liveKey]);

  const causes = live ?? remembered;

  return useMemo(() => {
    if (!causes) return null;
    const reasons: QuickNavToolReasons = {};
    for (const entry of Object.keys(causes) as QuickNavEntryId[]) {
      const cause = causes[entry];
      if (cause === "signInRequired") {
        reasons[entry] = t(
          "sharedSign.signInRequiredBody",
          "Sign in to request signatures and see requests sent to you.",
        ).replace(/\.\s*$/, "");
        continue;
      }
      if (cause === "groupSigningOff") {
        
        reasons[entry] = t(
          "sharedSign.disabledBody",
          "Collaborative signing isn't enabled on this server.",
        ).replace(/\.\s*$/, "");
        continue;
      }
      if (!cause) continue;
      
      const { key, fallback } = getDisabledLabel(cause);
      reasons[entry] = t(key, fallback).replace(/:\s*$/, "");
    }
    return reasons;
  }, [causes, t]);
}
