import { NavKey } from "@editor/components/shared/config/types";

export interface SettingsSearchEntry {
  
  section: NavKey;
  
  anchor: string;
  
  labelKey: string;
  
  labelFallback: string;
  
  keywords?: string[];
}

export const SETTINGS_SEARCH_INDEX: SettingsSearchEntry[] = [
  
  {
    section: "general",
    anchor: "setting-language",
    labelKey: "settings.general.language",
    labelFallback: "Language",
    keywords: ["locale", "translation", "i18n"],
  },
  
  {
    section: "general",
    anchor: "setting-hotkeys-search",
    labelKey: "settings.hotkeys.title",
    labelFallback: "Keyboard Shortcuts",
    keywords: ["hotkey", "shortcut", "keybinding", "keyboard"],
  },
  
  {
    section: "adminAi",
    anchor: "adminAiGeneral",
    labelKey: "admin.settings.ai.general.connection",
    labelFallback: "Connection",
    keywords: ["ai", "engine", "url", "timeout", "enable", "connection"],
  },
  {
    section: "adminAi",
    anchor: "adminAiCapabilities",
    labelKey: "admin.settings.ai.general.capabilities.title",
    labelFallback: "Capabilities",
    keywords: ["chat", "features", "classify", "math", "comment"],
  },
  {
    section: "adminAi",
    anchor: "adminAiModels",
    labelKey: "settings.ai.models",
    labelFallback: "Models & Providers",
    keywords: ["llm", "openai", "anthropic", "ollama", "model", "provider"],
  },
  {
    section: "adminAi",
    anchor: "adminAiDocuments",
    labelKey: "settings.ai.documents",
    labelFallback: "Documents & RAG",
    keywords: ["rag", "embedding", "retrieval", "vector", "index", "search"],
  },
  {
    section: "adminAi",
    anchor: "adminAiLimits",
    labelKey: "settings.ai.limits",
    labelFallback: "Limits & Performance",
    keywords: ["tokens", "rate", "concurrency", "guardrail", "performance"],
  },
  
  {
    section: "general",
    anchor: "hotkeys",
    labelKey: "settings.hotkeys.title",
    labelFallback: "Keyboard Shortcuts",
    keywords: ["hotkey", "shortcut", "keybinding", "keyboard"],
  },
  {
    section: "general",
    anchor: "ai-settings",
    labelKey: "ai.settings.title",
    labelFallback: "AI assistant",
    keywords: ["AI", "CLI", "Antigravity", "model", "Google"],
  },
  {
    section: "adminGeneral",
    anchor: "adminEndpoints",
    labelKey: "settings.configuration.endpoints",
    labelFallback: "Endpoints",
    keywords: ["endpoint", "api", "routes", "disable tool"],
  },
  {
    section: "adminGeneral",
    anchor: "adminStorageSharing",
    labelKey: "settings.configuration.storageSharing",
    labelFallback: "File Storage & Sharing",
    keywords: ["storage", "sharing", "share link", "quota"],
  },
  {
    section: "adminGeneral",
    anchor: "adminFolderAccess",
    labelKey: "settings.configuration.folderAccess",
    labelFallback: "Folder Access",
    keywords: ["folder", "directory", "path", "allowlist"],
  },
  {
    section: "adminGeneral",
    anchor: "adminFeatures",
    labelKey: "admin.settings.features.serverCertificate.label",
    labelFallback: "Certificate Signing",
    keywords: ["certificate", "signing", "sign with hvh"],
  },
  {
    section: "adminConnections",
    anchor: "adminMcp",
    labelKey: "settings.configuration.mcp",
    labelFallback: "MCP Server",
    keywords: ["mcp", "model context protocol", "tools"],
  },
  {
    section: "adminConnections",
    anchor: "adminConnections",
    labelKey: "settings.configuration.connections",
    labelFallback: "Single sign-on",
    keywords: ["sso", "saml", "oauth", "google", "keycloak", "smtp", "mail"],
  },
  {
    section: "adminLegal",
    anchor: "adminPrivacy",
    labelKey: "settings.configuration.privacy",
    labelFallback: "Privacy",
    keywords: ["privacy", "analytics", "tracking", "robots", "metrics"],
  },
  {
    section: "adminLegal",
    anchor: "adminLegal",
    labelKey: "settings.configuration.legal",
    labelFallback: "Legal documents",
    keywords: ["legal", "terms", "privacy policy", "cookie"],
  },
  {
    section: "adminSecurity",
    anchor: "auditLogging",
    labelKey: "settings.licensingAnalytics.audit",
    labelFallback: "Audit log",
    keywords: ["audit", "log", "retention", "events"],
  },
  {
    section: "adminSecurity",
    anchor: "pdfPermissions",
    labelKey: "admin.settings.security.honorOwnerPasswords.label",
    labelFallback: "Honor PDF permissions",
    keywords: [
      "pdf",
      "owner",
      "password",
      "permissions",
      "restrictions",
      "honorOwnerPasswords",
    ],
  },
  {
    section: "adminSecurity",
    anchor: "pdfPermissions",
    labelKey: "admin.settings.security.blockSignedPdfEdits.label",
    labelFallback: "Block changes to signed PDFs",
    keywords: ["pdf", "signed", "signature", "edit", "blockSignedPdfEdits"],
  },
  {
    section: "adminDatabase",
    anchor: "adminDatabase",
    labelKey: "settings.configuration.database",
    labelFallback: "Database",
    keywords: ["database", "postgres", "h2", "backup", "restore", "datasource"],
  },
];
