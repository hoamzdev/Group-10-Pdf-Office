import { invoke } from "@tauri-apps/api/core";

const pops = new Set<Promise<unknown>>();

let loading = 0;

export function trackLaunchFilePop<T>(pop: Promise<T>): Promise<T> {
  pops.add(pop);
  void pop.finally(() => pops.delete(pop)).catch(() => {});
  return pop;
}

export function beginLoadingLaunchFiles(): void {
  loading++;
}

export function endLoadingLaunchFiles(): void {
  loading = Math.max(0, loading - 1);
}

export async function launchFilesPending(): Promise<boolean> {
  await Promise.allSettled([...pops]);
  if (loading > 0) return true;
  try {
    
    return (await invoke<string[]>("get_opened_files")).length > 0;
  } catch {
    return false;
  }
}
