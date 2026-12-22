import type React from "react";
import type { IconName } from "@editor/ui/Icon";

export type SuperSearchGroupId = "files" | "tools" | "settings" | "processor";

export interface SuperSearchResult {
  
  key: string;
  
  group: string;
  title: string;
  subtitle?: string;
  
  privateContent?: boolean;
  
  iconName?: IconName;
  icon?: React.ReactNode;
  score: number;
  onSelect: () => void | Promise<void>;
}

export interface SuperSearchGroup {
  id: string;
  label: string;
  
  sectionLabel?: string;
  results: SuperSearchResult[];
}

export interface SuperSearchScope {
  id: string;
  label: string;
  aliases?: string[];
}

export interface UseSuperSearchResult {
  
  groups: SuperSearchGroup[];
  
  flatResults: SuperSearchResult[];
  
  loadingFiles: boolean;
}

export interface SuperSearchQueryOptions {
  scopeIds?: readonly string[];
}

export interface SuperSearchGates {
  isAdmin: boolean;
  loginEnabled: boolean;
  portalAccessible?: boolean;
  
  showSettingsWhenNoLogin?: boolean;
  
  isAnonymous?: boolean;
}

export interface PortalEntityScopeDef {
  id:
    | "portal-users"
    | "portal-policies"
    | "portal-pipelines"
    | "portal-sources";
  
  viewId: string;
  
  settingsKey?: string;
  labelKey: string;
  labelFallback: string;
  aliases: readonly string[];
}

export const PORTAL_DOCS_SCOPE_ID = "portal-docs";

export const PORTAL_ENTITY_SCOPE_DEFS: readonly PortalEntityScopeDef[] = [
  {
    id: "portal-users",
    viewId: "users",
    settingsKey: "users",
    labelKey: "portal.nav.users",
    labelFallback: "Users",
    aliases: ["user", "users", "member", "members"],
  },
  {
    id: "portal-policies",
    viewId: "policies",
    labelKey: "portal.nav.policies",
    labelFallback: "Policies",
    aliases: ["policy", "policies"],
  },
  {
    id: "portal-pipelines",
    viewId: "pipelines",
    labelKey: "portal.nav.pipelines",
    labelFallback: "Pipelines",
    aliases: ["pipeline", "pipelines"],
  },
  {
    id: "portal-sources",
    viewId: "sources",
    labelKey: "portal.nav.sources",
    labelFallback: "Sources",
    aliases: ["source", "sources"],
  },
];
