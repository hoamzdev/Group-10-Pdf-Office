import { invoke } from "@tauri-apps/api/core";

const QUIET_MS = 1500;

export function logDropDiagnostic(message: string): void {
  void invoke("log_drop_diagnostic", { message }).catch(() => {});
}

export function folderOf(path: string | null | undefined): string {
  if (!path) return "no path";
  
  const cut = path.startsWith("/")
    ? path.lastIndexOf("/")
    : Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  if (cut < 0) return "no folder";
  return cut === 0 ? path[0] : path.slice(0, cut);
}

function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot) : "(none)";
}

function describe(transfer: DataTransfer | null): string {
  if (!transfer) return "no data";
  const types = Array.from(transfer.types ?? []).join(", ");
  const items = Array.from(transfer.items ?? [])
    .map((item) => `${item.kind} ${item.type || "?"}`)
    .join(", ");
  const files = Array.from(transfer.files ?? [])
    .map((file) => `${extension(file.name)} ${file.size} B`)
    .join(", ");
  return `types [${types}] items [${items}] files [${files}]`;
}

export function captureDropDiagnostics(): () => void {
  let enteredAt: number | null = null;
  let lastOverAt = 0;
  
  let fromPage = false;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const since = (from: number) => `${Math.round(performance.now() - from)} ms`;

  const armQuiet = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      if (enteredAt === null) return;
      logDropDiagnostic(
        `no dragover for ${QUIET_MS} ms and no drop, ${since(enteredAt)} after the drag entered (it left the window, or the drop is being held back)`,
      );
      enteredAt = null;
    }, QUIET_MS);
  };

  const enter = (event: DragEvent) => {
    if (fromPage || enteredAt !== null) return;
    enteredAt = performance.now();
    lastOverAt = enteredAt;
    logDropDiagnostic(`drag entered: ${describe(event.dataTransfer)}`);

    armQuiet();
  };
  const over = (event: DragEvent) => {
    if (fromPage) return;
    enter(event);
    lastOverAt = performance.now();
    armQuiet();
  };
  const drop = (event: DragEvent) => {
    if (fromPage) return;
    clearTimeout(quiet);
    logDropDiagnostic(
      `drop ${since(lastOverAt)} after the last dragover: ${describe(event.dataTransfer)}`,
    );
    enteredAt = null;
  };
  const start = () => {
    fromPage = true;
  };
  const end = () => {
    fromPage = false;
  };

  const listeners: [string, (event: DragEvent) => void][] = [
    ["dragstart", start],
    ["dragend", end],
    ["dragenter", enter],
    ["dragover", over],
    ["drop", drop],
  ];
  for (const [type, listener] of listeners) {
    document.addEventListener(type, listener as EventListener, true);
  }
  return () => {
    clearTimeout(quiet);
    for (const [type, listener] of listeners) {
      document.removeEventListener(type, listener as EventListener, true);
    }
  };
}
