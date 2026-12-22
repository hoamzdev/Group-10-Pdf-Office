import react from "@vitejs/plugin-react-swc";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import type { PluginOption, Rollup } from "vite";
import type { PreRenderedAsset } from "rollup";
import tsconfigPaths from "vite-tsconfig-paths";
// oxlint-disable-next-line no-restricted-imports -- config runs in node, before the aliases exist
import { iconSvgr } from "./scripts/icons/svgrOptions.mts";
// oxlint-disable-next-line no-restricted-imports -- config runs in node, before the aliases exist
import { embedpdfFontFallbackPlugin } from "./scripts/embedpdfFontFallbackPatch.mts";
import { viteStaticCopy } from "vite-plugin-static-copy";
// oxlint-disable-next-line no-restricted-imports -- build-time config validation
import { validateDesktopGoogleDriveConfig } from "./scripts/desktopGoogleDriveConfig.mjs";

const DESKTOP_TSCONFIG = "./tsconfig.desktop.vite.json";

const mjsToJsAssetFileNames = (assetInfo: PreRenderedAsset) =>
  assetInfo.names.some((name) => name.endsWith(".mjs"))
    ? "assets/[name]-[hash].js"
    : "assets/[name]-[hash][extname]";

type ManualChunkMeta = Parameters<Rollup.GetManualChunk>[1];

const startupModulesByOutput = new WeakMap<ManualChunkMeta, Set<string>>();

function startupModules(meta: ManualChunkMeta): Set<string> {
  let modules = startupModulesByOutput.get(meta);
  if (modules) return modules;
  modules = new Set();
  const queue = [...meta.getModuleIds()].filter(
    (id) => meta.getModuleInfo(id)?.isEntry,
  );
  for (const id of queue) {
    if (modules.has(id)) continue;
    modules.add(id);
    queue.push(...(meta.getModuleInfo(id)?.importedIds ?? []));
  }
  startupModulesByOutput.set(meta, modules);
  return modules;
}

function packageNameOf(id: string): string | null {
  const marker = "node_modules/";
  const index = id.lastIndexOf(marker);
  if (index === -1 || (index > 0 && id[index - 1] !== "/")) return null;
  const [first, second] = id.slice(index + marker.length).split("/");
  if (!first) return null;
  return first.startsWith("@") ? `${first}/${second ?? ""}` : first;
}

function inScope(pkg: string, scope: string): boolean {
  return pkg === scope || pkg.startsWith(`${scope}/`);
}

const MARKDOWN_PACKAGE_PREFIXES = [
  "remark-",
  "rehype-",
  "micromark",
  "mdast-",
  "hast-",
  "unist-",
  "estree-util-",
  "style-to-",
  "character-entities",
  "vfile",
] as const;

const MARKDOWN_PACKAGES = new Set([
  "react-markdown",
  "unified",
  "parse-entities",
  "decode-named-character-reference",
  "markdown-table",
  "devlop",
  "longest-streak",
  "ccount",
  "zwitch",
  "trough",
  "bail",
  "is-plain-obj",
  "property-information",
  "space-separated-tokens",
  "comma-separated-tokens",
  "trim-lines",
  "html-url-attributes",
  "@ungap/structured-clone",
]);

function isMarkdownPackage(pkg: string): boolean {
  return (
    MARKDOWN_PACKAGES.has(pkg) ||
    MARKDOWN_PACKAGE_PREFIXES.some((prefix) => pkg.startsWith(prefix))
  );
}

export default defineConfig(async ({ command }) => {
  const devWorktreeLabel =
    command === "serve" ? (process.env.HVH_DEV_LABEL ?? "") : "";
  // Always load desktop env layering (.env + .env.desktop + .env.desktop.local).
  const env = loadEnv("desktop", import.meta.dirname, "");

  if (command === "build") {
    validateDesktopGoogleDriveConfig(env);
  }

  return {
    cacheDir: resolve(import.meta.dirname, "node_modules", ".vite-desktop"),
    resolve: {
      dedupe: ["react", "react-dom"],
    },
    define: {
      __DEV_WORKTREE_LABEL__: JSON.stringify(devWorktreeLabel),
    },
    plugins: [
      embedpdfFontFallbackPlugin(),
      iconSvgr(),
      react(),
      tsconfigPaths({
        projects: [DESKTOP_TSCONFIG],
      }),
      ...(process.env.ANALYZE === "true"
        ? [
            (await import("rollup-plugin-visualizer")).visualizer({
              filename: "dist/stats.json",
              template: "raw-data",
              gzipSize: true,
              brotliSize: true,
              emitFile: false,
            }) as PluginOption,
          ]
        : []),
      viteStaticCopy({
        targets: [
          {
            src: "node_modules/pdfjs-dist/cmaps/*",
            dest: "pdfjs/cmaps",
          },
          {
            src: "node_modules/pdfjs-dist/standard_fonts/*",
            dest: "pdfjs/standard_fonts",
          },
          {
            src: "src/editor/assets/brand/modern-logo/*",
            dest: "modern-logo",
          },
          {
            src: "assets/server-fonts/*",
            dest: "fonts",
          },
        ],
      }),
    ],
    worker: {
      plugins: () => [tsconfigPaths({ projects: [DESKTOP_TSCONFIG] })],
      rollupOptions: {
        output: {
          assetFileNames: mjsToJsAssetFileNames,
        },
      },
    },
    server: {
      host: true,
      warmup: {
        clientFiles: ["./src/index.tsx", "./src/editor/App.tsx", "./src/editor/routes/Landing.tsx"],
      },
      // Matches devUrl port in src-tauri/tauri.conf.json
      port: 5173,
      strictPort: true,
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
    build: {
      target: "esnext",
      modulePreload: {
        resolveDependencies: (filename, deps, { hostType }) =>
          hostType === "html" ? [filename, ...deps] : deps,
      },
      reportCompressedSize: false,
      cssMinify: "lightningcss" as const,
      rollupOptions: {
        output: {
          assetFileNames: mjsToJsAssetFileNames,
          manualChunks(id: string, meta: ManualChunkMeta) {
            if (id.includes("material-symbols-icons.json"))
              return "vendor-iconset";
            if (id.includes("?url")) return undefined;
            if (id.includes("vite/preload-helper")) return "vendor-preload";

            const pkg = packageNameOf(id);
            if (!pkg) return undefined;

            if (pkg === "pdfjs-dist") return "vendor-pdfjs";
            if (pkg === "@embedpdf/engines") return "vendor-embedpdf";
            if (pkg === "@embedpdf/pdfium") return "vendor-pdfium";
            if (
              pkg === "@embedpdf/core" ||
              pkg === "@embedpdf/models" ||
              pkg === "@embedpdf/utils" ||
              pkg === "@embedpdf/plugin-spread"
            ) {
              return "vendor-embedpdf-core";
            }
            if (inScope(pkg, "@embedpdf")) return "vendor-embedpdf";
            if (isMarkdownPackage(pkg)) return "vendor-markdown";
            if (pkg === "@mui/icons-material") return "vendor-mui-icons";
            if (pkg === "@iconify/react") return "vendor-iconify";
            if (
              pkg.includes("react") ||
              pkg === "scheduler" ||
              inScope(pkg, "@mantine") ||
              inScope(pkg, "@mui") ||
              inScope(pkg, "@emotion") ||
              inScope(pkg, "@iconify")
            ) {
              return startupModules(meta).has(id) ? "vendor-ui" : undefined;
            }
            if (pkg === "@cantoo/pdf-lib" || pkg === "pdf-lib")
              return "vendor-pdflib";
            if (pkg === "jszip" || pkg === "pako") return "vendor-zip";
            if (pkg.includes("i18next")) return "vendor-i18n";
          },
        },
      },
    },
    optimizeDeps: {
      exclude: ["@embedpdf/pdfium"],
    },
    base: "./",
  };
});
