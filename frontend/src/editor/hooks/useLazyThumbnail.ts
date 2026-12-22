import { useEffect, useRef, useState } from "react";
import type { FileId } from "@editor/types/file";
import {
  useFileManagement,
  useFileSelectors,
} from "@editor/contexts/FileContext";
import { useIndexedDB } from "@editor/contexts/IndexedDBContext";
import { generateThumbnailForFile } from "@editor/utils/thumbnailUtils";
import { readDiskFile } from "@editor/services/localFolderContents";
import { usePdfAccess } from "@editor/hooks/usePdfAccess";
import { getPdfAccess } from "@editor/services/pdfAccessService";

const THUMBNAIL_SIZE_LIMIT = 100 * 1024 * 1024;

const LAZY_THUMB_CONCURRENCY = 2;
let activeLazyThumbs = 0;
const lazyThumbQueue: Array<() => Promise<void>> = [];

export function scheduleLazyThumb(task: () => Promise<void>): void {
  lazyThumbQueue.push(task);
  drainLazyThumbQueue();
}

function drainLazyThumbQueue(): void {
  if (activeLazyThumbs >= LAZY_THUMB_CONCURRENCY) return;
  const next = lazyThumbQueue.shift();
  if (!next) return;
  activeLazyThumbs++;
  void next().finally(() => {
    activeLazyThumbs--;
    drainLazyThumbQueue();
  });
}

const STUB_THUMB_FLUSH_MS = 500;
const pendingStubThumbs = new Map<
  FileId,
  { thumbnail: string; apply: (id: FileId, thumbnail: string) => void }
>();
let stubThumbFlushTimer: ReturnType<typeof setTimeout> | null = null;

function queueStubThumbUpdate(
  fileId: FileId,
  thumbnail: string,
  apply: (id: FileId, thumbnail: string) => void,
): void {
  pendingStubThumbs.set(fileId, { thumbnail, apply });
  stubThumbFlushTimer ??= setTimeout(() => {
    stubThumbFlushTimer = null;
    const batch = Array.from(pendingStubThumbs);
    pendingStubThumbs.clear();
    for (const [id, entry] of batch) entry.apply(id, entry.thumbnail);
  }, STUB_THUMB_FLUSH_MS);
}

export function useLazyThumbnail(
  fileId: FileId,
  size: number,
  thumbnailUrl?: string,
  isEncrypted = false,
  enabled = true,
): string | undefined {
  const access = usePdfAccess(fileId);
  const locked = isEncrypted && !access;
  const [generated, setGenerated] = useState<{
    fileId: FileId;
    thumbnail: string;
  }>();
  const indexedDB = useIndexedDB();
  const { updateHVHFileStub } = useFileManagement();
  const selectors = useFileSelectors();
  const attempted = useRef<FileId | undefined>(undefined);

  useEffect(() => {
    if (locked) {
      attempted.current = undefined;
      return;
    }
    if (
      !enabled ||
      thumbnailUrl ||
      size >= THUMBNAIL_SIZE_LIMIT ||
      attempted.current === fileId
    )
      return;
    attempted.current = fileId;
    let cancelled = false;
    let completed = false;

    scheduleLazyThumb(async () => {

      if (cancelled) return;
      try {
        const file =
          selectors.getFile(fileId) ?? (await indexedDB.loadFile(fileId));
        if (!file || cancelled) return;
        const thumbnail = await generateThumbnailForFile(file);
        if (!thumbnail || cancelled) return;
        setGenerated({ fileId, thumbnail });
        void indexedDB.updateThumbnail(
          fileId,
          thumbnail,
          getPdfAccess(file)?.encrypted ?? false,
        );
        queueStubThumbUpdate(fileId, thumbnail, (id, url) =>
          updateHVHFileStub(id, { thumbnailUrl: url }),
        );
      } catch {
        // non-critical
      } finally {
        if (!cancelled) completed = true;
      }
    });

    return () => {
      cancelled = true;
      if (!completed && attempted.current === fileId)
        attempted.current = undefined;
    };
  }, [
    fileId,
    size,
    thumbnailUrl,
    locked,
    enabled,
    indexedDB,
    updateHVHFileStub,
    selectors,
  ]);

  return locked
    ? undefined
    : (thumbnailUrl ??
        (generated?.fileId === fileId ? generated.thumbnail : undefined));
}

const diskThumbCache = new Map<string, string>();

const DISK_THUMB_CACHE_MAX_BYTES = 48 * 1024 * 1024;
let diskThumbCacheBytes = 0;

function cacheDiskThumb(key: string, url: string): void {
  const prior = diskThumbCache.get(key);
  if (prior !== undefined) diskThumbCacheBytes -= prior.length;
  while (
    diskThumbCacheBytes + url.length > DISK_THUMB_CACHE_MAX_BYTES &&
    diskThumbCache.size > 0
  ) {
    
    const oldest = diskThumbCache.keys().next().value!;
    diskThumbCacheBytes -= diskThumbCache.get(oldest)!.length;
    diskThumbCache.delete(oldest);
  }
  diskThumbCache.set(key, url);
  diskThumbCacheBytes += url.length;
}

const THUMBABLE_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "svg",
]);

function canEverThumbnail(name: string): boolean {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return THUMBABLE_EXTENSIONS.has(ext);
}

export function useDiskThumbnail(entry: {
  path: string;
  name: string;
  sizeBytes: number;
  lastModified: number;
}): string | undefined {
  const key = `${entry.path}|${entry.lastModified}|${entry.sizeBytes}`;
  const [thumb, setThumb] = useState<string | undefined>(() => {
    const hit = diskThumbCache.get(key);
    return hit === "" ? undefined : hit;
  });

  useEffect(() => {
    const cached = diskThumbCache.get(key);
    if (cached !== undefined) {
      setThumb(cached === "" ? undefined : cached);
      return;
    }
    if (entry.sizeBytes >= THUMBNAIL_SIZE_LIMIT) return;
    if (!canEverThumbnail(entry.name)) return;
    let cancelled = false;
    scheduleLazyThumb(async () => {
      if (cancelled || diskThumbCache.has(key)) return;
      try {
        const file = await readDiskFile(entry);
        if (!file || cancelled) return;
        const url = await generateThumbnailForFile(file);

        cacheDiskThumb(key, url);
        if (!cancelled && url) setThumb(url);
      } catch {
        cacheDiskThumb(key, "");
      }
    });
    return () => {
      cancelled = true;
    };
    // The key encodes every field of `entry` this effect reads.
  }, [key]);

  return thumb;
}
