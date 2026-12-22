
import { getExternalHref } from "@editor/utils/externalUrl";

export type OpenExternalTab = (url: string) => Promise<void>;

export const openExternalTab: OpenExternalTab = async (
  url: string,
): Promise<void> => {
  const safeHref = getExternalHref(url);
  if (!safeHref) {
    console.warn("[openExternalTab] Refused to open unsafe URL:", url);
    return;
  }
  window.open(safeHref, "_blank", "noopener,noreferrer");
};
