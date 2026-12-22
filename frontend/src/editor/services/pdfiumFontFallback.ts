import { getFontBaseUrl } from "@editor/services/fontBaseUrl";
import type {
  FontEntry,
  FontFallbackConfig,
  FontVariant,
} from "@embedpdf/engines";
import { FontCharset } from "@embedpdf/models";

const liberation = (family: "Sans" | "Serif" | "Mono"): FontVariant[] => [
  { url: `Liberation${family}-Regular.ttf`, weight: 400 },
  { url: `Liberation${family}-Bold.ttf`, weight: 700 },
  { url: `Liberation${family}-Italic.ttf`, weight: 400, italic: true },
  { url: `Liberation${family}-BoldItalic.ttf`, weight: 700, italic: true },
];

const METRIC_COMPATIBLE_SANS = liberation("Sans");

export type LocalFontFallbackConfig = FontFallbackConfig & {
  fontFamilies: Record<"serif" | "monospace" | "wide", FontEntry>;
};

export function getLocalFontFallbackConfig(): LocalFontFallbackConfig {
  return {
    baseUrl: getFontBaseUrl(),
    defaultFont: "NotoSans-Regular.ttf",
    fonts: {
      [FontCharset.ANSI]: METRIC_COMPATIBLE_SANS,
      [FontCharset.DEFAULT]: METRIC_COMPATIBLE_SANS,
      [FontCharset.CYRILLIC]: METRIC_COMPATIBLE_SANS,
      [FontCharset.GREEK]: METRIC_COMPATIBLE_SANS,
      [FontCharset.VIETNAMESE]: "NotoSans-Regular.ttf",
      [FontCharset.EASTERNEUROPEAN]: METRIC_COMPATIBLE_SANS,
      [FontCharset.ARABIC]: "NotoSansArabic-Regular.ttf",
      [FontCharset.HEBREW]: "NotoSansHebrew-Regular.ttf",
      [FontCharset.THAI]: "NotoSansThai-Regular.ttf",
      [FontCharset.SHIFTJIS]: "NotoSansJP-Regular.ttf",
      [FontCharset.HANGEUL]: "NotoSansKR-Regular.ttf",
      [FontCharset.GB2312]: "NotoSansSC-Regular.ttf",
      [FontCharset.CHINESEBIG5]: "NotoSansTC-Regular.ttf",
    },

    fontFamilies: {
      serif: liberation("Serif"),
      monospace: liberation("Mono"),
      wide: [
        { url: "DejaVuSans.ttf", weight: 400 },
        { url: "DejaVuSans-Bold.ttf", weight: 700 },
        { url: "DejaVuSans-Oblique.ttf", weight: 400, italic: true },
        { url: "DejaVuSans-BoldOblique.ttf", weight: 700, italic: true },
      ],
    },
  };
}
