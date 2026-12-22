import i18n from "i18next";
import type { TFunction } from "i18next";

const SECTION_TRANSLATION_PREFIXES: Partial<Record<string, string[]>> = {
  general: ["settings.general", "settings.hotkeys", "account"],
  users: ["settings.workspace", "settings.team", "users", "portal.users"],
  "api-keys": ["settings.developer"],
  connectionMode: ["settings.connection"],
  planBilling: ["settings.planBilling"],
  adminGeneral: [
    "admin.settings.general",
    "admin.settings.features",
    "admin.settings.endpoints",
    "admin.settings.storageSharing",
    "admin.settings.folderAccess",
  ],
  adminAdvanced: ["admin.settings.advanced"],
  adminDatabase: ["admin.settings.database"],

  adminAi: ["admin.settings.ai"],
  adminSecurity: ["admin.settings.security", "admin.settings.connections"],
  adminConnections: [
    "admin.settings.connections",
    "admin.settings.mail",
    "admin.settings.telegram",
    "admin.settings.mcp",
  ],
  adminLegal: ["admin.settings.legal", "admin.settings.privacy"],
  adminPlan: [
    "settings.planBilling",
    "admin.settings.premium",
    "settings.licensingAnalytics",
  ],
  adminAudit: ["settings.licensingAnalytics"],
  adminUsage: ["settings.licensingAnalytics"],
};

export const getTranslationPrefixesForNavKey = (key: string): string[] => {
  const explicitPrefixes = SECTION_TRANSLATION_PREFIXES[key] ?? [];

  const inferredPrefixes: string[] = [];

  if (key.startsWith("admin")) {
    const adminSuffix = key.replace(/^admin/, "");
    const normalizedAdminSuffix =
      adminSuffix.charAt(0).toLowerCase() + adminSuffix.slice(1);
    inferredPrefixes.push(`admin.settings.${normalizedAdminSuffix}`);
  } else {
    inferredPrefixes.push(`settings.${key}`);
  }

  return Array.from(new Set([...explicitPrefixes, ...inferredPrefixes]));
};

const INTERPOLATION_PLACEHOLDER_PATTERN = /\{\{\s*[^}]+?\s*\}\}/;
const INDEXED_TRANS_TAG_PATTERN = /<\/?\d+>/g;
const SEARCHABLE_TEXT_PATTERN = /[\p{L}\p{N}]/u;

export const sanitizeSearchableTranslationString = (
  value: string,
): string | null => {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (INTERPOLATION_PLACEHOLDER_PATTERN.test(trimmed)) {
    return null;
  }

  if (!trimmed.match(INDEXED_TRANS_TAG_PATTERN)) {
    return trimmed;
  }

  const sanitized = trimmed
    .replace(INDEXED_TRANS_TAG_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();

  return SEARCHABLE_TEXT_PATTERN.test(sanitized) ? sanitized : null;
};

export const flattenTranslationStrings = (value: unknown): string[] => {
  if (typeof value === "string") {
    const sanitized = sanitizeSearchableTranslationString(value);
    return sanitized ? [sanitized] : [];
  }

  if (Array.isArray(value)) {
    return value.flatMap(flattenTranslationStrings);
  }

  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap(
      flattenTranslationStrings,
    );
  }

  return [];
};

export const buildMatchSnippet = (text: string, query: string): string => {
  const normalizedText = text.toLocaleLowerCase();
  const normalizedQuery = query.toLocaleLowerCase();
  const matchIndex = normalizedText.indexOf(normalizedQuery);

  if (matchIndex === -1) {
    return text;
  }

  const source = normalizedText.length === text.length ? text : normalizedText;

  const maxLength = 84;
  const contextPadding = 28;
  const start = Math.max(0, matchIndex - contextPadding);
  const end = Math.min(
    source.length,
    matchIndex + query.length + contextPadding,
  );
  const snippet = source.slice(start, end);

  if (snippet.length <= maxLength) {
    return `${start > 0 ? "…" : ""}${snippet}${end < source.length ? "…" : ""}`;
  }

  return `${start > 0 ? "…" : ""}${snippet.slice(0, maxLength)}${end < source.length ? "…" : ""}`;
};

const contentCache = new Map<string, string[]>();
let contentCacheLanguage: string | undefined;

i18n.on("loaded", () => contentCache.clear());

export function getSettingsSectionContent(key: string, t: TFunction): string[] {
  if (contentCacheLanguage !== i18n.language) {
    contentCache.clear();
    contentCacheLanguage = i18n.language;
  }
  const cached = contentCache.get(key);
  if (cached) return cached;

  const content = getTranslationPrefixesForNavKey(key).flatMap((prefix) =>
    flattenTranslationStrings(
      t(prefix, { returnObjects: true, defaultValue: {} }),
    ),
  );
  contentCache.set(key, content);
  return content;
}

export function findSettingsContentMatch(
  key: string,
  query: string,
  t: TFunction,
): string | null {
  const normalizedQuery = query.toLocaleLowerCase();
  return (
    getSettingsSectionContent(key, t).find((text) =>
      text.toLocaleLowerCase().includes(normalizedQuery),
    ) ?? null
  );
}
