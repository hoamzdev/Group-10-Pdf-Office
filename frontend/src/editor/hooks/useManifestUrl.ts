import { useEffect, useRef, useState } from "react";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { useLogoAssets } from "@editor/hooks/useLogoAssets";

export const MAX_SHORT_NAME_CODE_POINTS = 12;

export interface ManifestIcon {
  src?: string;
  sizes?: string;
  type?: string;
  purpose?: string;
  [key: string]: unknown;
}

export interface StaticManifest {
  name?: string;
  short_name?: string;
  start_url?: string;
  scope?: string;
  id?: string;
  icons?: ManifestIcon[];
  [key: string]: unknown;
}

export function resolveAppName(
  value: string | null | undefined,
): string | null {
  if (value == null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function truncateShortName(name: string): string {
  const codePoints = Array.from(name);
  if (codePoints.length <= MAX_SHORT_NAME_CODE_POINTS) {
    return name;
  }
  return `${codePoints
    .slice(0, MAX_SHORT_NAME_CODE_POINTS - 1)
    .join("")}\u2026`;
}

export function resolveManifestUrl(
  value: string | undefined,
  base: string,
): string | undefined {
  if (typeof value !== "string" || value.trim() === "") {
    return undefined;
  }
  return new URL(value, base).toString();
}

export function mergeManifestName(
  manifest: StaticManifest,
  appName: string | null,
): StaticManifest {
  if (appName == null) {
    return manifest;
  }
  return {
    ...manifest,
    name: appName,
    short_name: truncateShortName(appName),
  };
}

export function absolutizeManifestUrls(
  manifest: StaticManifest,
  base: string,
): StaticManifest {
  const next: StaticManifest = { ...manifest };
  for (const key of ["start_url", "scope"] as const) {
    const resolved = resolveManifestUrl(next[key], base);
    if (resolved !== undefined) {
      next[key] = resolved;
    }
  }
  
  if (typeof next.start_url === "string" && typeof next.id === "string") {
    next.id =
      resolveManifestUrl(next.id, new URL(next.start_url).origin) ?? next.id;
  }
  if (Array.isArray(next.icons)) {
    next.icons = next.icons.map((icon) => {
      const resolved = resolveManifestUrl(icon.src, base);
      return resolved !== undefined ? { ...icon, src: resolved } : icon;
    });
  }
  return next;
}

export interface UseManifestUrlResult {
  
  manifestHref: string;
}

export function useManifestUrl(): UseManifestUrlResult {
  const { config } = useAppConfig();
  const { manifestHref } = useLogoAssets();
  const appName = resolveAppName(config?.appNameNavbar);

  const [href, setHref] = useState(manifestHref);
  const createdUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (appName == null) {

      if (createdUrlRef.current) {
        URL.revokeObjectURL(createdUrlRef.current);
        createdUrlRef.current = null;
      }
      setHref(manifestHref);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function buildManifestUrl() {
      try {
        const response = await fetch(manifestHref, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Failed to fetch manifest (HTTP ${response.status})`);
        }
        const staticManifest = (await response.json()) as StaticManifest;

        const merged = mergeManifestName(staticManifest, appName);

        const manifestBase = new URL(manifestHref, window.location.origin);
        const resolved = absolutizeManifestUrls(
          merged,
          manifestBase.toString(),
        );
        const blob = new Blob([JSON.stringify(resolved)], {
          type: "application/manifest+json",
        });
        const newUrl = URL.createObjectURL(blob);

        if (cancelled) {
          URL.revokeObjectURL(newUrl);
          return;
        }

        if (createdUrlRef.current) {
          URL.revokeObjectURL(createdUrlRef.current);
        }
        createdUrlRef.current = newUrl;
        setHref(newUrl);
      } catch (error) {
        if (cancelled) {

          return;
        }

        if (createdUrlRef.current) {
          URL.revokeObjectURL(createdUrlRef.current);
          createdUrlRef.current = null;
        }
        console.error(
          "[useManifestUrl] Failed to build runtime manifest:",
          error,
        );
        setHref(manifestHref);
      }
    }

    buildManifestUrl();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [manifestHref, appName]);

  useEffect(() => {
    return () => {
      if (createdUrlRef.current) {
        URL.revokeObjectURL(createdUrlRef.current);
        createdUrlRef.current = null;
      }
    };
  }, []);

  return { manifestHref: href };
}
