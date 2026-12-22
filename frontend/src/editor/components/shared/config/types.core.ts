import type React from "react";
import type { IconName } from "@editor/ui/Icon";

export const VALID_NAV_KEYS = [
  "preferences",
  "notifications",
  "connections",
  "account",
  "general",
  "people",
  "teams",
  "security",
  "identity",
  "plan",
  "payments",
  "requests",
  "developer",
  "api-keys",
  "hotkeys",
  "adminGeneral",
  "adminSecurity",
  "adminConnections",
  "adminPrivacy",
  "adminDatabase",
  "adminAdvanced",
  "adminLegal",
  "adminPremium",
  "adminFeatures",
  "adminPlan",
  "adminAudit",
  "adminUsage",
  "adminEndpoints",
  "adminStorageSharing",
  "adminFolderAccess",
  "adminMcp",
  "adminAiGeneral",
  "adminAiModels",
  "adminAiDocuments",
  "adminAiLimits",
  
  "adminAi",
  "help",
  "feedback",
  "legal",
  
  "about",
  "payg",
  "account-link",

  "users",
  "billing",
  "audit",
  "storage",
] as const;

export type NavKey = (typeof VALID_NAV_KEYS)[number];

export interface ConfigNavItem {
  key: NavKey;
  label: string;
  
  description?: string;
  icon: IconName;
  component: React.ReactNode;
  disabled?: boolean;
  disabledTooltip?: string;
  badge?: string;
  badgeColor?: string;
  
  fullBleed?: boolean;
}

export interface ConfigNavSection {
  
  id?: string;
  title: string;
  items: ConfigNavItem[];
  
  mergeAt?: "lead" | "append";
}
