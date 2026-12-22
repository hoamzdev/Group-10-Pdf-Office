

import type { HVHFileStub } from "@editor/types/fileContext";
import { stripBasePath } from "@editor/constants/app";

const SESSION_KEY = "hvh.workbench.session";

const SESSION_VERSION = 2;
const RETURN_PATH_KEY = "hvh.workbench.editorReturnPath";

export interface WorkbenchSession {
  fileIds: string[];
  selectedFileIds: string[];
  
  workbench?: string;
  activeFileId?: string;
  
  userId?: string | null;
}

export function originalIdOf(stub: HVHFileStub): string {
  return stub.originalFileId || stub.id;
}

export function readWorkbenchSession(): WorkbenchSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkbenchSession> & {
      v?: number;
    };
    if (parsed.v !== SESSION_VERSION) return null;
    if (!Array.isArray(parsed.fileIds)) return null;
    return {
      fileIds: parsed.fileIds.filter((id) => typeof id === "string"),
      selectedFileIds: Array.isArray(parsed.selectedFileIds)
        ? parsed.selectedFileIds.filter((id) => typeof id === "string")
        : [],
      workbench:
        typeof parsed.workbench === "string" ? parsed.workbench : undefined,
      activeFileId:
        typeof parsed.activeFileId === "string"
          ? parsed.activeFileId
          : undefined,
      userId: typeof parsed.userId === "string" ? parsed.userId : null,
    };
  } catch {
    return null;
  }
}

let writesSuspended = false;

export function suspendWorkbenchSession(): void {
  writesSuspended = true;
  clearWorkbenchSession();
}

export function resumeWorkbenchSession(): void {
  writesSuspended = false;
}

export function writeWorkbenchSession(session: WorkbenchSession): void {
  if (writesSuspended) return;
  try {

    const owner = session.userId ?? readWorkbenchSession()?.userId ?? null;
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...session, userId: owner, v: SESSION_VERSION }),
    );
  } catch {

    clearWorkbenchSession();
  }
}

export async function fingerprintOwner(userId: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(userId),
    );
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 32);
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < userId.length; i++) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv-${hash.toString(16)}`;
}

export function clearWorkbenchSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // A record we cannot remove is also one we cannot read.
  }
}

const SEEDABLE_VIEWS = ["viewer", "fileEditor", "pageEditor"];

let applyingRestoredView = false;
let restoreGeneration = 0;

export function beginRestoredView(): number {
  applyingRestoredView = true;
  return ++restoreGeneration;
}

export function endRestoredView(token: number): void {
  if (token === restoreGeneration) applyingRestoredView = false;
}

export function isApplyingRestoredView(): boolean {
  return applyingRestoredView;
}

export function isSeedableView(
  view: string | undefined,
): view is "viewer" | "fileEditor" | "pageEditor" {
  return view !== undefined && SEEDABLE_VIEWS.includes(view);
}

export function saveEditorReturnPath(): void {
  try {
    const path =
      stripBasePath(window.location.pathname) + window.location.search;
    sessionStorage.setItem(RETURN_PATH_KEY, path);
  } catch {
    // Best-effort: the switch back just lands on the editor root.
  }
}

export function takeEditorReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_PATH_KEY);
    if (path !== null) sessionStorage.removeItem(RETURN_PATH_KEY);
    return path;
  } catch {
    return null;
  }
}
