

const pending = new Set<string>();
const listeners = new Set<() => void>();

export function setPendingUnlocks(fileIds: readonly string[]): void {
  const next = new Set(fileIds);
  if (next.size === pending.size && [...next].every((id) => pending.has(id))) {
    return;
  }
  pending.clear();
  for (const id of next) pending.add(id);
  version += 1;
  for (const listener of listeners) listener();
}

export function addPendingUnlocks(fileIds: readonly string[]): void {
  setPendingUnlocks([...pending, ...fileIds]);
}

export function isAwaitingUnlock(fileId: string): boolean {
  return pending.has(fileId);
}

let version = 0;

export function pendingUnlocksVersion(): number {
  return version;
}

export function subscribeToPendingUnlocks(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
