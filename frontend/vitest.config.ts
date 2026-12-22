import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import tsconfigPaths from "vite-tsconfig-paths";
// oxlint-disable-next-line no-restricted-imports -- config runs in node, before the aliases exist
import { iconSvgr } from "./scripts/icons/svgrOptions.mts";
// oxlint-disable-next-line no-restricted-imports -- config runs in node, before the aliases exist
import { embedpdfFontFallbackPlugin } from "./scripts/embedpdfFontFallbackPatch.mts";

const frontendPackage: { dependencies: Record<string, string> } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);

const MANTINE_PACKAGES = Object.keys(frontendPackage.dependencies).filter(
  (name) => name.startsWith("@mantine/"),
);

const TEST_DEFAULTS = {
  testTimeout: 10000,
  hookTimeout: 10000,
  pool: process.env.CI ? "forks" : "threads",
  deps: {
    optimizer: { web: { enabled: true, include: MANTINE_PACKAGES } },
  },
  testTransformMode: { web: ["**/*"] },
  onConsoleLog(_log: string, type: "stdout" | "stderr") {
    if (type === "stdout" && !process.env.VITEST_CONSOLE) return false;
  },
};

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/editor/setupTests.ts"],
    css: false,
    exclude: [
      "node_modules/",
      "src/**/*.spec.ts",
      "src/editor/tests/test-fixtures/**",
    ],
    ...TEST_DEFAULTS,
    coverage: {
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "src/editor/setupTests.ts",
        "src/editor/setupTests.ts",
        "**/*.d.ts",
        "src/editor/tests/test-fixtures/**",
        "src/**/*.spec.ts",
      ],
    },
    projects: [
      {
        test: {
          name: "desktop",
          ...TEST_DEFAULTS,
          include: ["src/editor/**/*.test.{ts,tsx}"],
          environment: "jsdom",
          globals: true,
          setupFiles: ["./src/editor/setupTests.ts"],
          server: { deps: { inline: [/@embedpdf\/engines/] } },
        },
        plugins: [
          embedpdfFontFallbackPlugin(),
          iconSvgr(),
          react(),
          tsconfigPaths({
            projects: ["./tsconfig.json"],
          }),
        ],
        esbuild: {
          target: "es2020",
        },
      },
    ],
  },
  esbuild: {
    target: "es2020",
  },
});
