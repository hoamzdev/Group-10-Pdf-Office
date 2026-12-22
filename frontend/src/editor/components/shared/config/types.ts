import type {
  ConfigNavItem as CoreConfigNavItem,
  ConfigNavSection as CoreConfigNavSection,
} from "@editor/components/shared/config/types.core";
import { VALID_NAV_KEYS as CORE_NAV_KEYS } from "@editor/components/shared/config/types.core";

export const VALID_NAV_KEYS = [
  ...CORE_NAV_KEYS,
  "connectionMode",
  "planBilling",
] as const;

export type NavKey = (typeof VALID_NAV_KEYS)[number];

export interface ConfigNavItem extends Omit<CoreConfigNavItem, "key"> {
  key: NavKey;
}

export interface ConfigNavSection extends Omit<CoreConfigNavSection, "items"> {
  items: ConfigNavItem[];
}
