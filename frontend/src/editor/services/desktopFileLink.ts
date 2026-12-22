import { invoke, isTauri } from "@tauri-apps/api/core";
import type {
  DiskFileState,
  DiskUnavailableReason,
  PresentDiskFileState,
} from "@editor/services/desktopFileLink.core";

export type { DiskFileState, DiskUnavailableReason, PresentDiskFileState };

export const desktopFileLinkingSupported = true;

const COULD_NOT_LOOK: DiskFileState = {
  availability: "unavailable",
  reason: "unknown",
};

export async function getDiskFileState(path: string): Promise<DiskFileState> {
  if (!isTauri()) return COULD_NOT_LOOK;
  try {
    return await invoke<DiskFileState>("file_disk_state", { path });
  } catch (error) {
    console.error("[desktopFileLink] file_disk_state failed:", error);
    return COULD_NOT_LOOK;
  }
}

export async function watchDiskPaths(paths: string[]): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke(paths.length > 0 ? "watch_disk_paths" : "unwatch_disk_paths", {
      paths,
    });
  } catch (error) {
    console.error("[desktopFileLink] watch_disk_paths failed:", error);
  }
}

export async function onDiskFilesChanged(
  handler: (paths: string[]) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  try {
    const { listen } = await import("@tauri-apps/api/event");
    return await listen<{ paths: string[] }>("disk-files-changed", (event) =>
      handler(event.payload?.paths ?? []),
    );
  } catch (error) {
    console.error("[desktopFileLink] disk change listener failed:", error);
    return () => {};
  }
}

export async function readFileFromDisk(
  path: string,
): Promise<ArrayBuffer | null> {
  if (!isTauri()) return null;
  try {
    const { readFile } = await import("@tauri-apps/plugin-fs");
    const bytes = await readFile(path);

    return bytes.byteOffset === 0 &&
      bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        );
  } catch (error) {
    console.error("[desktopFileLink] readFileFromDisk failed:", path, error);
    return null;
  }
}
