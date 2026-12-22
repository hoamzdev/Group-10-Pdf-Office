import { TFunction } from "i18next";

export const getSynonyms = (t: TFunction, toolId: string): string[] => {
  try {
    const candidateKeys = [`home.${toolId}.tags`, `${toolId}.tags`];
    const tags = candidateKeys
      .map((key) => ({ key, value: t(key) }))
      .find(({ key, value }) => value && value !== key)?.value;

    if (!tags) return [];

    return tags
      .split(",")
      .map((tag: string) => tag.trim())
      .filter((tag: string) => tag.length > 0);
  } catch (error) {
    console.error(
      `[Tags] Failed to get translated synonyms for tool ${toolId}:`,
      error,
    );
    return [];
  }
};
