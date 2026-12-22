

function getBasePath(): string {
  
  if (typeof document !== "undefined") {
    const baseElement = document.querySelector("base");
    if (baseElement) {
      const href = baseElement.getAttribute("href");
      if (href && href !== "%BASE_URL%") {
        return href.replace(/\/$/, "").replace(/^\.$/, "").replace(/^\/$/, "");
      }
    }
  }

  return (import.meta.env.BASE_URL || "/")
    .replace(/\/$/, "")
    .replace(/^\.$/, "")
    .replace(/^\/$/, "");
}

export const BASE_PATH = getBasePath();

export const ANNOTATION_RECREATION_DELAY_MS = 50;
export const ANNOTATION_VERIFICATION_DELAY_MS = 100;

export const withBasePath = (path: string): string => {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${clean}`;
};

export const absoluteWithBasePath = (path: string): string => {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${BASE_PATH}${clean}`;
};

export const stripBasePath = (pathname: string): string => {
  if (!BASE_PATH) return pathname;
  if (pathname === BASE_PATH) return "/";
  if (pathname.startsWith(`${BASE_PATH}/`)) {
    return pathname.slice(BASE_PATH.length);
  }
  return pathname;
};
