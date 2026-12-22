import { withBasePath } from "@editor/constants/app";

export function getFontBaseUrl(): string {
  const fontPath = withBasePath("/fonts");
  return typeof window === "undefined"
    ? fontPath
    : new URL(fontPath, window.location.href).href;
}

export function subscribeToFontBaseUrl(_onChange: () => void): () => void {
  return () => {};
}
