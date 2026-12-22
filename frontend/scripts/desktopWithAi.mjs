import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { prepareAiRuntime } from "./prepareAiRuntime.mjs";

try {
  await prepareAiRuntime();
  const arguments_ = process.argv.slice(2);
  const build = arguments_.includes("--build");
  const vite = new URL("../node_modules/vite/bin/vite.js", import.meta.url);
  const child = spawn(process.execPath, [fileURLToPath(vite), ...(build ? ["build"] : []), "--mode", "desktop", ...arguments_.filter(value => value !== "--build")], {
    stdio: "inherit", windowsHide: true,
  });
  child.on("error", error => { console.error(error.message); process.exitCode = 1; });
  child.on("exit", code => { process.exitCode = code ?? 1; });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
} catch (error) { console.error(`Desktop AI setup failed: ${error.message}`); process.exitCode = 1; }
