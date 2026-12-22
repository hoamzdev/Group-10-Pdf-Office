
export function buildMobileRouteUrl(params: {
  configuredUrl: string;
  sessionId: string;
  origin: string;
  basePath: string;
  
  routePath: string;
}): string {
  const { configuredUrl, sessionId, origin, basePath, routePath } = params;
  const query = `?session=${sessionId}`;
  const route = `${basePath}/${routePath}`;

  const trimmed = configuredUrl.trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        const subpath = parsed.pathname.replace(/\/+$/, "");
        return subpath
          ? `${parsed.origin}${subpath}/${routePath}${query}`
          : `${parsed.origin}${route}${query}`;
      }
    } catch {
      // invalid configured URL — fall through to the current-origin default
    }
  }

  return `${origin}${route}${query}`;
}

export function buildMobileScannerUrl(params: {
  configuredUrl: string;
  sessionId: string;
  origin: string;
  basePath: string;
}): string {
  return buildMobileRouteUrl({ ...params, routePath: "mobile-scanner" });
}
