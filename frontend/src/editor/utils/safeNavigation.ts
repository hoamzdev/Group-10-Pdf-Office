

const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

export function toSafeWebUrl(url: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(url, window.location.origin);
  } catch {
    return null;
  }
  return SAFE_PROTOCOLS.has(parsed.protocol) ? parsed : null;
}

export function openExternalUrl(url: string): void {
  const safe = toSafeWebUrl(url);
  if (safe) window.open(safe.href, "_blank", "noopener,noreferrer");
}

export function assignLocation(url: string): void {
  const safe = toSafeWebUrl(url);
  if (safe) window.location.assign(safe.href);
}
