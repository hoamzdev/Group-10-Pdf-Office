
export interface DiskFileEntry {
  
  path: string;
  name: string;
  sizeBytes: number;
  lastModified: number;
}

export interface DiskDirEntry {
  path: string;
  name: string;
}

export interface DiskListing {
  files: DiskFileEntry[];
  directories: DiskDirEntry[];
}

export const canListDirectory = false;

export interface ListDirectoryOptions {
  onProgress?: (checked: number, total: number) => void;
}

export async function listDirectory(
  _directory: string,
  _options?: ListDirectoryOptions,
): Promise<DiskListing | null> {
  return null;
}

export async function makeDiskDirectory(
  _parent: string,
  _name: string,
): Promise<string | null> {
  return null;
}

export async function readDiskFile(
  _entry: DiskFileEntry,
): Promise<File | null> {
  return null;
}

export async function writeDiskFile(
  _directory: string,
  _name: string,
  _bytes: Blob,
): Promise<string | null> {
  return null;
}
