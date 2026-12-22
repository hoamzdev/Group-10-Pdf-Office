// Maintainer command: refresh official release metadata, then review and commit the lock file.
import { writeFile } from "node:fs/promises";
const platforms = {
  "win32-x64": "windows_amd64",
  "win32-arm64": "windows_arm64",
  "darwin-x64": "darwin_amd64",
  "darwin-arm64": "darwin_arm64",
  "linux-x64": "linux_amd64",
  "linux-arm64": "linux_arm64",
};
async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Release metadata HTTP ${response.status}: ${url}`);
  return response.json();
}
const entries = await Promise.all(Object.entries(platforms).map(async ([platform, google]) => {
  const agy = await json(`https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/${google}.json`);
  return [platform, {
    antigravity: { version: agy.version, url: agy.url, integrity: `sha512-${Buffer.from(agy.sha512, "hex").toString("base64")}` },
  }];
}));
await writeFile(new URL("./ai-runtime.lock.json", import.meta.url), JSON.stringify({ schemaVersion: 1, platforms: Object.fromEntries(entries) }, null, 2) + "\n");
console.log("Updated official AI runtime release metadata. Review ai-runtime.lock.json before shipping.");
