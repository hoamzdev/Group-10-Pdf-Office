

export type DiskUnavailableReason = "permission" | "offline" | "unknown";

export type DiskFileState =
  | { availability: "present"; size: number; modifiedMs: number }
  | { availability: "gone" }
  | { availability: "unavailable"; reason: DiskUnavailableReason };

export type PresentDiskFileState = Extract<
  DiskFileState,
  { availability: "present" }
>;

export const desktopFileLinkingSupported = false;

export async function getDiskFileState(_path: string): Promise<DiskFileState> {
  return { availability: "unavailable", reason: "unknown" };
}

export async function readFileFromDisk(
  _path: string,
): Promise<ArrayBuffer | null> {
  return null;
}

export async function watchDiskPaths(_paths: string[]): Promise<void> {}

export async function onDiskFilesChanged(
  _handler: (paths: string[]) => void,
): Promise<() => void> {
  return () => {};
}
