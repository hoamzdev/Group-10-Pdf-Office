// Download verified native runtimes at build time; end users need no Node, Python, or CLI setup.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { basename, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../src-tauri/runtime/", import.meta.url));
const destination = join(root, "ai");
const lockUrl = new URL("./ai-runtime.lock.json", import.meta.url);

export function platformForTarget(target, platform = process.platform, arch = process.arch) {
  if (!target) return `${platform}-${arch}`;
  const cpu = target.startsWith("aarch64-") ? "arm64" : target.startsWith("x86_64-") ? "x64" : null;
  const os = target.includes("windows") ? "win32" : target.includes("apple-darwin") ? "darwin" : target.includes("linux") ? "linux" : null;
  if (!cpu || !os) throw new Error(`Unsupported AI runtime target: ${target}`);
  return `${os}-${cpu}`;
}

export function verifyIntegrity(bytes, integrity) {
  if (!/^sha512-[A-Za-z0-9+/]+=*$/.test(integrity)) throw new Error("Missing SHA512 release integrity.");
  if (`sha512-${createHash("sha512").update(bytes).digest("base64")}` !== integrity) throw new Error("AI runtime checksum mismatch.");
}

export function validateArchiveEntries(entries) {
  for (const entry of entries) {
    const normalized = entry.replaceAll("\\", "/");
    if (normalized.startsWith("/") || normalized.includes(":") || normalized.split("/").includes(".."))
      throw new Error("Unsafe runtime archive entry.");
  }
}

async function hash(path) {
  const digest = createHash("sha512");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest("base64");
}

async function files(directory) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (item.isDirectory()) result.push(...await files(join(directory, item.name)));
    else if (item.isFile()) result.push(join(directory, item.name));
    else throw new Error("Runtime archives must not contain symbolic links.");
  }
  return result;
}

async function download(release, path) {
  const url = new URL(release.url);
  if (url.protocol !== "https:" || url.hostname !== "storage.googleapis.com")
    throw new Error("AI runtime download must use an official release host.");
  const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw new Error(`AI runtime download failed (HTTP ${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 400 * 1024 * 1024) throw new Error("AI runtime archive is too large.");
  verifyIntegrity(bytes, release.integrity);
  await writeFile(path, bytes);
}

async function extract(archive, directory) {
  await mkdir(directory, { recursive: true });
  const { stdout } = await exec("tar", ["-tf", archive], { maxBuffer: 4 * 1024 * 1024 });
  validateArchiveEntries(stdout.trim().split(/\r?\n/));
  await exec("tar", ["-xf", archive, "-C", directory], { maxBuffer: 4 * 1024 * 1024 });
  await files(directory); // reject links before copying any extracted payload into the bundle
}

async function removeGenerated(path) {
  const absolute = resolve(path);
  if (!absolute.startsWith(resolve(root) + sep)) throw new Error("Refusing cleanup outside generated runtime directory.");
  await rm(absolute, { force: true, recursive: true });
}

async function notices(directory) {
  await writeFile(join(directory, "THIRD_PARTY_NOTICES.txt"),
    "Google Antigravity CLI: https://antigravity.google/docs/\nVersions and release checksums: installed.json and the application source ai-runtime.lock.json.\n");
  return ["THIRD_PARTY_NOTICES.txt"];
}

export async function prepareAiRuntime(target = process.env.TAURI_ENV_TARGET_TRIPLE) {
  const platform = platformForTarget(target);
  const lock = JSON.parse(await readFile(lockUrl, "utf8"));
  const release = lock.platforms[platform];
  if (!release) throw new Error(`No pinned AI runtimes for ${platform}.`);
  const fingerprint = createHash("sha256").update(JSON.stringify({ platform, release })).digest("hex");
  try {
    const installed = JSON.parse(await readFile(join(destination, "installed.json"), "utf8"));
    if (installed.fingerprint === fingerprint && Object.keys(installed.files).length >= 2) {
      let valid = true;
      for (const [name, expected] of Object.entries(installed.files)) {
        const path = resolve(destination, name);
        if (!path.startsWith(resolve(destination) + sep) || await hash(path) !== expected) { valid = false; break; }
      }
      if (valid) {
        for (const name of await notices(destination)) installed.files[name] = await hash(join(destination, name));
        await writeFile(join(destination, "installed.json"), JSON.stringify(installed, null, 2) + "\n");
        console.log(`Bundled AI runtimes ready (${platform}, checksums verified).`); return;
      }
    }
  } catch { /* first build or incomplete cache: prepare the pinned releases */ }
  await mkdir(root, { recursive: true });
  const stage = await mkdtemp(join(root, ".ai-prepare-"));
  try {
    const payload = join(stage, "payload");
    const extension = platform.startsWith("win32-") ? ".exe" : "";
    await mkdir(join(payload, "antigravity"), { recursive: true });
    console.log(`Preparing bundled Google runtime for ${platform}…`);
    const agyDownload = join(stage, extension ? "agy.exe" : "agy.tar.gz");
    await download(release.antigravity, agyDownload);
    const agyTarget = join(payload, "antigravity", `agy${extension}`);
    if (extension) await cp(agyDownload, agyTarget);
    else {
      const directory = join(stage, "google");
      await extract(agyDownload, directory);
      const binary = (await files(directory)).find(path => ["antigravity", "agy"].includes(basename(path)));
      if (!binary) throw new Error("Official Google archive contains no runtime executable.");
      await cp(binary, agyTarget); await chmod(agyTarget, 0o755);
    }
    await notices(payload);
    const sums = {};
    for (const path of await files(payload)) sums[relative(payload, path).split(sep).join("/")] = await hash(path);
    await writeFile(join(payload, "installed.json"), JSON.stringify({ fingerprint, platform, versions: {
      google: release.antigravity.version,
    }, files: sums }, null, 2) + "\n");
    await removeGenerated(destination);
    await rename(payload, destination);
    console.log("AI runtimes bundled successfully. End users do not need a separate CLI installation.");
  } finally { await removeGenerated(stage); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { await prepareAiRuntime(process.argv[2]); }
  catch (error) { console.error(`Cannot prepare bundled AI: ${error.message}`); process.exitCode = 1; }
}
