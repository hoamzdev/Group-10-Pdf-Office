

import { generateId } from "@editor/utils/generateId";

declare const folderTag: unique symbol;
export type FolderId = string & { readonly [folderTag]: "FolderId" };

export const ROOT_FOLDER_ID: null = null;

export const LOCAL_PSEUDO_FOLDER_ID = "__local__" as const;
export type LocalPseudoFolderId = typeof LOCAL_PSEUDO_FOLDER_ID;

export const FOLDER_COLOR_PALETTE = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
] as const;

export type FolderPaletteColor = (typeof FOLDER_COLOR_PALETTE)[number];

export type FolderKind = "server" | "virtual" | "local";

export interface FolderRecord {
  id: FolderId;
  
  kind?: FolderKind;
  name: string;
  parentFolderId: FolderId | null;
  
  directory?: string;
  
  color?: string;
  icon?: string;
  createdAt: number;
  updatedAt: number;
}

export function folderKind(folder: Pick<FolderRecord, "kind">): FolderKind {
  return folder.kind ?? "server";
}

export interface FolderTreeNode {
  folder: FolderRecord;
  children: FolderTreeNode[];
  depth: number;
}

export interface FolderBreadcrumbEntry {
  id: FolderId | null;
  name: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseFolderId(value: unknown): FolderId {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    throw new Error(`Invalid FolderId: ${String(value)}`);
  }
  return value as FolderId;
}

const DISK_FOLDER_ID_PREFIX = "disk:";

export function diskFolderId(path: string): FolderId {
  const bytes = new TextEncoder().encode(path);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${DISK_FOLDER_ID_PREFIX}${b64}` as FolderId;
}

export function isDiskFolderId(id: string): boolean {
  return id.startsWith(DISK_FOLDER_ID_PREFIX);
}

export function diskFolderPath(id: string): string | null {
  if (!isDiskFolderId(id)) return null;
  const b64 = id
    .slice(DISK_FOLDER_ID_PREFIX.length)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  try {
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function createFolderId(): FolderId {
  return generateId() as FolderId;
}

export function pickFolderColor(seed: string): FolderPaletteColor {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % FOLDER_COLOR_PALETTE.length;
  return FOLDER_COLOR_PALETTE[idx];
}
