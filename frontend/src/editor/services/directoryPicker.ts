

import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { PickedDirectory } from "@editor/services/directoryPicker.core";
export type { PickedDirectory };

export const canPickDirectory = isTauri();

export async function pickDirectory(): Promise<PickedDirectory | null> {
  if (!canPickDirectory) return null;
  const picked = await open({ directory: true, multiple: false });
  if (typeof picked !== "string" || picked.length === 0) return null;
  
  const name =
    picked
      .replace(/[\\/]+$/, "")
      .split(/[\\/]/)
      .pop() || picked;
  return { path: picked, name };
}
