import type { NavKey } from "@editor/components/shared/config/types";

export const BASE_SECTION_ALIASES: Partial<Record<string, NavKey>> = {
  help: "about",
  legal: "about",
  adminAiGeneral: "adminAi",
  adminAiModels: "adminAi",
  adminAiDocuments: "adminAi",
  adminAiLimits: "adminAi",
  hotkeys: "general",
  account: "general",
  adminFeatures: "adminGeneral",
  adminStorageSharing: "adminGeneral",
  adminFolderAccess: "adminGeneral",
  adminEndpoints: "adminGeneral",
  adminMcp: "adminConnections",
  adminPrivacy: "adminLegal",
};
