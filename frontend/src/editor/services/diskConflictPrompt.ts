import { FileId } from "@editor/types/fileContext";

export interface DiskConflictRequest {
  fileId: FileId;
  name: string;
  
  onUseDisk: () => void;
}

type Listener = (queue: DiskConflictRequest[]) => void;

const queue: DiskConflictRequest[] = [];
const listeners = new Set<Listener>();

function emit(): void {
  const snapshot = [...queue];
  for (const listener of listeners) listener(snapshot);
}

export function requestDiskConflictChoice(request: DiskConflictRequest): void {
  if (queue.some((q) => q.fileId === request.fileId)) return;
  queue.push(request);
  emit();
}

export function subscribeDiskConflicts(listener: Listener): () => void {
  listeners.add(listener);
  listener([...queue]);
  return () => listeners.delete(listener);
}

export function resolveDiskConflict(choice: "mine" | "disk"): void {
  const request = queue.shift();
  if (!request) return;
  if (choice === "disk") {
    try {
      request.onUseDisk();
    } catch (error) {
      console.error("[diskConflictPrompt] use-disk failed:", error);
    }
  }
  emit();
}

export function cancelDiskConflict(fileId: FileId): void {
  const at = queue.findIndex((q) => q.fileId === fileId);
  if (at === -1) return;
  queue.splice(at, 1);
  emit();
}

export function __resetDiskConflicts(): void {
  queue.length = 0;
  listeners.clear();
}
