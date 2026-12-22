

import { ToolId } from "@editor/types/toolId";
import { FolderId } from "@editor/types/folder";

declare const tag: unique symbol;
export type FileId = string & { readonly [tag]: "FileId" };

export interface ToolOperation {
  toolId: ToolId;
  timestamp: number;
  
  label?: string;
}

export interface BaseFileMetadata {
  id: FileId;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  createdAt?: number;

  isLeaf: boolean; 
  originalFileId: string; 
  versionNumber: number; 
  parentFileId?: FileId; 
  toolHistory?: ToolOperation[];

  derivedFromTool?: boolean;

  sourceFileIds?: FileId[];

  folderId?: FolderId | null;

  remoteStorageId?: number; 
  remoteStorageUpdatedAt?: number; 
  remoteOwnerUsername?: string; 
  remoteOwnedByCurrentUser?: boolean; 
  remoteAccessRole?: string; 
  remoteSharedViaLink?: boolean; 
  remoteHasShareLinks?: boolean; 
  remoteHasUserShares?: boolean; 
  remoteShareToken?: string; 
}

export interface FileState {
  name: string;
  size: number;
}
