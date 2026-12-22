import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { platformForTarget, verifyIntegrity, validateArchiveEntries } from "./prepareAiRuntime.mjs";

test("maps cross-build targets to the correct native runtime", () => {
  assert.equal(platformForTarget("aarch64-apple-darwin"), "darwin-arm64");
  assert.equal(platformForTarget("x86_64-pc-windows-msvc"), "win32-x64");
  assert.equal(platformForTarget("aarch64-unknown-linux-gnu"), "linux-arm64");
  assert.throws(() => platformForTarget("i686-pc-windows-msvc"), /Unsupported/);
});
test("rejects a modified release and malformed checksums", () => {
  const payload = Buffer.from("official runtime");
  const integrity = `sha512-${createHash("sha512").update(payload).digest("base64")}`;
  assert.doesNotThrow(() => verifyIntegrity(payload, integrity));
  assert.throws(() => verifyIntegrity(Buffer.from("modified"), integrity), /checksum mismatch/);
  assert.throws(() => verifyIntegrity(payload, "sha1-unsafe"), /SHA512/);
});
test("rejects archive traversal paths before extraction", () => {
  assert.doesNotThrow(() => validateArchiveEntries(["antigravity/agy"]));
  for (const entry of ["../outside", "package/../../outside", "/absolute", "C:\\outside", "package\\..\\outside"])
    assert.throws(() => validateArchiveEntries([entry]), /Unsafe/);
});
test("every shipped platform pins Antigravity to an official, integrity-checked artifact", async () => {
  const lock = JSON.parse(await readFile(new URL("./ai-runtime.lock.json", import.meta.url), "utf8"));
  assert.equal(Object.keys(lock.platforms).length, 6);
  for (const providers of Object.values(lock.platforms)) {
    assert.equal(providers.codex, undefined);
    assert.match(providers.antigravity.integrity, /^sha512-/);
    assert.ok(providers.antigravity.version);
    assert.equal(new URL(providers.antigravity.url).hostname, "storage.googleapis.com");
  }
  const config = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  assert.equal(config.bundle.resources["runtime/ai/"], "ai-runtime/");
  assert.match(config.build.beforeBuildCommand, /desktopWithAi/);
});
