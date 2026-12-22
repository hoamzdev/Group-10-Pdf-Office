
import { open as shellOpen } from "@tauri-apps/plugin-shell";

export type OpenExternal = (url: string) => Promise<void>;

export const openExternal: OpenExternal = async (
  url: string,
): Promise<void> => {
  await shellOpen(url);
};
