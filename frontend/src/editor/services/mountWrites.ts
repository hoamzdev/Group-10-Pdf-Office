import { writeDiskFile } from "@editor/services/localFolderContents";

export interface MountWriteItem {
  name: string;
  
  bytes: () => Promise<Blob | null>;
}

export async function writeIntoMount(
  directory: string | undefined,
  items: MountWriteItem[],
): Promise<{ written: boolean[]; failedCount: number }> {
  const written: boolean[] = items.map(() => false);
  let failedCount = 0;
  for (let i = 0; i < items.length; i++) {
    try {
      const blob = directory ? await items[i].bytes() : null;
      const result =
        blob && directory
          ? await writeDiskFile(directory, items[i].name, blob)
          : null;
      if (result === null) {
        failedCount += 1;
      } else {
        written[i] = true;
      }
    } catch (err) {
      console.warn("[mountWrites] write into mount failed", err);
      failedCount += 1;
    }
  }
  return { written, failedCount };
}
