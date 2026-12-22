import type { TFunction } from "i18next";
import type { SuperSearchGroup } from "@editor/types/superSearch";

const NO_GROUPS: SuperSearchGroup[] = [];

export function useProcessorEntityGroups(
  _trimmed: string,
  _enabled: boolean,
  _t: TFunction,
  _navigate: (path: string) => void,
  _scopeEnabled?: (scopeId: string) => boolean,
  _isAdmin?: boolean,
): SuperSearchGroup[] {
  return NO_GROUPS;
}
