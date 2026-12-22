

const pending = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function publish(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function beginDamageCheck(fileId: string): void {
  pending.add(fileId);
}

export function settleDamageCheck(fileId: string): void {
  if (pending.delete(fileId)) publish();
}

export function isDamageCheckPending(fileId: string): boolean {
  return pending.has(fileId);
}

export function damageChecksVersion(): number {
  return version;
}

export function subscribeToDamageChecks(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
