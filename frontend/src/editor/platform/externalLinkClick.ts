import type { MouseEvent } from "react";
import { openExternal } from "@editor/platform/openExternal";

export function handleExternalLinkClick(
  url: string,
  event: MouseEvent<HTMLElement>,
): void {
  event.preventDefault();
  void openExternal(url);
}
