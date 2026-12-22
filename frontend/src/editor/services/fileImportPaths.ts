import { invoke } from "@tauri-apps/api/core";
import { pendingFilePathMappings } from "@editor/services/pendingFilePathMappings";
import { folderOf, logDropDiagnostic } from "@editor/services/dropDiagnostics";

interface FileDropBridge {
  postMessageWithAdditionalObjects(message: string, objects: File[]): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
}

function resolveWindowsPaths(
  bridge: FileDropBridge,
  files: File[],
): Promise<(string | null)[]> {
  return new Promise((resolve) => {
    const requestId = crypto.randomUUID();
    const finish = (paths: (string | null)[]) => {
      window.clearTimeout(timeout);
      bridge.removeEventListener("message", onMessage);
      resolve(paths);
    };
    const onMessage = (event: MessageEvent) => {
      const response = event.data;
      if (
        response?.type !== "hvh-file-drop-result" ||
        response.requestId !== requestId
      )
        return;
      finish(Array.isArray(response.paths) ? response.paths : []);
    };
    const timeout = window.setTimeout(() => finish([]), 5000);
    bridge.addEventListener("message", onMessage);
    try {
      bridge.postMessageWithAdditionalObjects(
        JSON.stringify({ type: "hvh-file-drop", requestId }),
        files,
      );
    } catch {
      finish([]);
    }
  });
}

function fileDropBridge(): FileDropBridge | undefined {
  return (window as Window & { chrome?: { webview?: FileDropBridge } }).chrome
    ?.webview;
}

function resolveDroppedPaths(files: File[]): Promise<(string | null)[]> {
  const bridge = fileDropBridge();
  return (
    bridge?.postMessageWithAdditionalObjects
      ? resolveWindowsPaths(bridge, files)
      : invoke<(string | null)[]>("resolve_dropped_file_paths", {
          files: files.map(({ name, size, lastModified }) => ({
            name,
            size,
            lastModified,
          })),
        })
  ).catch(() => []);
}

export function captureDroppedFilePaths(): () => void {
  const onDrop = (event: DragEvent) => {
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length === 0) return;
    
    const asked = performance.now();
    const paths = resolveDroppedPaths(files);
    
    void paths.then((resolved) =>
      logDropDiagnostic(
        `paths after ${Math.round(performance.now() - asked)} ms: ${files.map((_, index) => folderOf(resolved[index])).join(", ")}`,
      ),
    );
    files.forEach((file, index) => {
      pendingFilePathMappings.set(
        file,
        paths.then((paths) => paths[index] || undefined),
      );
    });
  };
  document.addEventListener("drop", onDrop, true);
  return () => document.removeEventListener("drop", onDrop, true);
}

export async function sourcePathForFile(
  file: File,
): Promise<string | undefined> {
  if (pendingFilePathMappings.has(file))
    return pendingFilePathMappings.get(file);
  const bridge = fileDropBridge();
  if (!bridge?.postMessageWithAdditionalObjects) return undefined;

  const path = resolveWindowsPaths(bridge, [file])
    .then((paths) => paths[0] || undefined)
    .catch(() => undefined);
  pendingFilePathMappings.set(file, path);
  return path;
}
