import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import TomlBackend from "@editor/i18n/tomlBackend";

const APP_LOCALE = "vi-VN";

i18n
  .use(TomlBackend)
  .use(initReactI18next)
  .init({
    lng: APP_LOCALE,
    fallbackLng: APP_LOCALE,
    supportedLngs: [APP_LOCALE],
    load: "currentOnly",
    nonExplicitSupportedLngs: false,
    debug: process.env.NODE_ENV === "development",
    initAsync: false,

    interpolation: {
      escapeValue: false,
    },

    backend: {
      loadPath: (lngs: string[], namespaces: string[]) => {
        const lng = lngs[0];
        const basePath = import.meta.env.BASE_URL || "/";
        const cleanBasePath = basePath.endsWith("/")
          ? basePath.slice(0, -1)
          : basePath;
        return `${cleanBasePath}/locales/${lng}/${namespaces[0]}.toml`;
      },
    },

    react: {
      useSuspense: true,
      bindI18n: "languageChanged loaded",
      bindI18nStore: "added removed",
      transEmptyNodeValue: "",
      transSupportBasicHtmlNodes: true,
      transKeepBasicHtmlNodesFor: ["br", "strong", "i", "p"],
    },
  });

document.documentElement.dir = "ltr";
document.documentElement.lang = APP_LOCALE;

(globalThis as Record<string, unknown>).i18next = i18n;

export default i18n;
