
const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

function getExternalUrlBase(): string | undefined {

  return typeof window !== "undefined" ? window.location?.href : undefined;
}

export function toSafeExternalUrl(rawUrl: string): URL | null {
  
  if (!rawUrl?.trim()) return null;
  try {
    const parsed = new URL(rawUrl, getExternalUrlBase());
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol) ? parsed : null;
  } catch {
    return null;
  }
}

export function getExternalHref(rawUrl: string): string | null {
  return toSafeExternalUrl(rawUrl)?.href ?? null;
}
