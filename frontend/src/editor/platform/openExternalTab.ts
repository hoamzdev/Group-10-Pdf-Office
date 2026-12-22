
import { openExternal } from "@editor/platform/openExternal";
import type { OpenExternalTab } from "@editor/platform/openExternalTab.core";
import { getExternalHref } from "@editor/utils/externalUrl";

export const openExternalTab: OpenExternalTab = async (
  url: string,
): Promise<void> => {
  const safeHref = getExternalHref(url);
  if (!safeHref) {
    console.warn("[openExternalTab] Refused to open unsafe URL:", url);
    return;
  }
  await openExternal(safeHref);
};
