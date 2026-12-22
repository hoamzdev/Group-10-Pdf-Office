import type { FolderId, FolderRecord } from "@editor/types/folder";

export function getFolderChain(
  folderId: FolderId | null | undefined,
  foldersById: ReadonlyMap<FolderId, FolderRecord>,
): FolderRecord[] {
  const chain: FolderRecord[] = [];
  const seen = new Set<FolderId>();
  let cursor = folderId;
  while (cursor != null && !seen.has(cursor)) {
    seen.add(cursor);
    const folder = foldersById.get(cursor);
    if (!folder) break;
    chain.unshift(folder);
    cursor = folder.parentFolderId;
  }
  return chain;
}

export function getFolderPath(
  folderId: FolderId | null | undefined,
  foldersById: ReadonlyMap<FolderId, FolderRecord>,
): string {
  return getFolderChain(folderId, foldersById)
    .map((folder) => folder.name)
    .join(" / ");
}
