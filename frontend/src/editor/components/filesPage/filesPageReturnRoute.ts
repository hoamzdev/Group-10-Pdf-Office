

const SESSION_KEY = "hvh.filesPage.returnRoute";
const SESSION_LABEL_KEY = "hvh.filesPage.returnLabel";

export interface FilesPageReturnRoute {
  route: string;
  label?: string;
}

let cachedSnapshot: FilesPageReturnRoute | null = null;
let cachedSerialised = "";

function readFromStorage(): FilesPageReturnRoute | null {
  try {
    const route = sessionStorage.getItem(SESSION_KEY);
    if (!route) return null;
    const label = sessionStorage.getItem(SESSION_LABEL_KEY) ?? undefined;
    return { route, label };
  } catch {
    return null;
  }
}

function refreshSnapshot(): void {
  const next = readFromStorage();
  const serialised = next ? `${next.route}|${next.label ?? ""}` : "";
  if (serialised !== cachedSerialised) {
    cachedSnapshot = next;
    cachedSerialised = serialised;
  }
}

export function setFilesPageReturnRoute(route: string, label?: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, route);
    if (label) sessionStorage.setItem(SESSION_LABEL_KEY, label);
    else sessionStorage.removeItem(SESSION_LABEL_KEY);
    refreshSnapshot();
    window.dispatchEvent(new CustomEvent("hvh-filespage-return-changed"));
  } catch {
    /* ignore */
  }
}

export function clearFilesPageReturnRoute(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_LABEL_KEY);
    refreshSnapshot();
    window.dispatchEvent(new CustomEvent("hvh-filespage-return-changed"));
  } catch {
    /* ignore */
  }
}

export function getFilesPageReturnRoute(): FilesPageReturnRoute | null {
  return cachedSnapshot;
}

export function subscribeFilesPageReturnRoute(
  listener: () => void,
): () => void {
  const handler = () => {
    refreshSnapshot();
    listener();
  };
  window.addEventListener("storage", handler);
  window.addEventListener("hvh-filespage-return-changed", handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("hvh-filespage-return-changed", handler);
  };
}

refreshSnapshot();
