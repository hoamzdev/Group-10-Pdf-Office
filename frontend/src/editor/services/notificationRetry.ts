import apiClient from "@editor/services/apiClient";
import { fileStorage } from "@editor/services/fileStorage";
import {
  indexedDBManager,
  type DatabaseConfig,
} from "@editor/services/indexedDBManager";
import { zipFileService } from "@editor/services/zipFileService";
import { REMOVE_PASSWORD_ENDPOINT } from "@editor/constants/toolEndpoints";
import type { FileId } from "@editor/types/file";
import { uploadableFile } from "@editor/utils/uploadableFile";

export interface RetryPayload {
  operation: string;
  endpoint: string;
  
  params: Record<string, unknown>;
  fileIds: string[];
  
  multiFile: boolean;
  
  errorCode: string | null;
  
  replayUnfaithful: boolean;
  recordedAt: number;
}

export const KIND_ERROR_CODES: Record<string, readonly string[]> = {
  INPUT_PASSWORD_PROTECTED: ["E004"],
  INPUT_CORRUPTED: ["E001", "E002", "E003"],
  INPUT_UNREPAIRABLE: ["E076"],
  COMPLIANCE_NOT_MET: ["E074"],
  INPUT_WRONG_TYPE: ["E006", "E014", "E018", "E061", "E075"],
  INPUT_UNREADABLE: ["E010", "E015", "E021", "E034"],
  INPUT_EMPTY: ["E005", "E012", "E016", "E020", "E032"],
  INPUT_UNAVAILABLE: ["E030", "E033"],
  TOOL_NOT_INSTALLED: ["E042", "E062", "E063", "E064", "E082"],
  STEP_CANNOT_RENDER_PAGE: ["E054"],
  STEP_TOOL_FAILED: ["E044", "E051", "E052", "E060", "E077", "E083"],
  STEP_INTERRUPTED: ["E053"],
  STEP_PAGE_TOO_LARGE: ["E081", "E084", "E085"],
  INPUT_IMAGE_TOO_LARGE: ["E086"],
  INPUT_DECOMPRESSES_TOO_LARGE: ["E087"],
  STEP_MISCONFIGURED: ["E040", "E041", "E043", "E050", "E070", "E072"],
};

const CLAIMED_CODES = new Set(Object.values(KIND_ERROR_CODES).flat());

export function kindClaims(kindId: string, errorCode: string): boolean {
  const claimed = KIND_ERROR_CODES[kindId];
  return claimed ? claimed.includes(errorCode) : !CLAIMED_CODES.has(errorCode);
}

export function stashMatchesKind(
  kindId: string,
  payload: RetryPayload,
): boolean {
  const claimed = KIND_ERROR_CODES[kindId];
  if (claimed) {
    return payload.errorCode !== null && claimed.includes(payload.errorCode);
  }
  return payload.errorCode === null || !CLAIMED_CODES.has(payload.errorCode);
}

const RETRY_DB_CONFIG: DatabaseConfig = {
  name: "hvh-pdf-retry",
  version: 1,
  stores: [{ name: "retryPayloads", keyPath: "fileId" }],
};

const STORE_NAME = "retryPayloads";

const MAX_RETAINED_PAYLOADS = 25;

interface StoredRetryRecord extends RetryPayload {
  fileId: string;
}

const SECRET_FIELD = /pass(word|phrase)|secret|token|credential/i;

export async function stashRetryPayload(
  payload: Omit<RetryPayload, "replayUnfaithful"> & { paramsMapped: boolean },
): Promise<void> {
  try {
    const fileIds = payload.fileIds.filter(isUsableId);
    if (!payload.operation.trim() || fileIds.length === 0) return;

    const { paramsMapped, ...rest } = payload;
    const record = {
      ...rest,
      fileIds,
      params: withoutSecrets(payload.params),
      replayUnfaithful: !paramsMapped || containsSecret(payload.params),
    };

    await writeRecords(fileIds.map((fileId) => ({ ...record, fileId })));
  } catch {
    // Nothing to recover: the bell simply offers no retry for this failure.
  }
}

export async function loadRetryPayload(
  fileId: string | null,
): Promise<RetryPayload | null> {
  if (!isUsableId(fileId)) return null;

  let record: StoredRetryRecord | undefined;
  try {
    record = await readRecord(fileId);
  } catch {
    return null;
  }
  if (!record) return null;

  if (!record.operation || !record.endpoint) return null;

  return {
    operation: record.operation,
    endpoint: record.endpoint,
    params: record.params ?? {},
    fileIds: record.fileIds ?? [fileId],

    multiFile: record.multiFile ?? false,
    errorCode: record.errorCode ?? null,
    replayUnfaithful: record.replayUnfaithful ?? true,
    recordedAt: record.recordedAt,
  };
}

export async function clearRetryPayload(fileId: string | null): Promise<void> {
  if (!isUsableId(fileId)) return;
  try {
    await deleteRecord(fileId);
  } catch {
    // The retry it describes has already happened, so nothing reads it again.
  }
}

export async function hasLocalFile(fileId: string | null): Promise<boolean> {
  if (!isUsableId(fileId)) return false;

  try {
    const stub = await fileStorage.getHVHFileStub(fileId as FileId);
    return stub !== null;
  } catch {
    return false;
  }
}

export interface RetryOutputFile {
  blob: Blob;
  filename: string;
}

export type RetryFailure = "notRetryable" | "fileMissing" | "serverMessage";

export interface RetryOutcome {
  ok: boolean;
  reason?: RetryFailure;
  message?: string | null;
  
  errorCode?: string | null;
  files?: RetryOutputFile[];
}

export async function unlockLocalDocument(
  fileId: string,
  password: string,
): Promise<RetryOutcome> {
  return postDocuments(REMOVE_PASSWORD_ENDPOINT, {}, [fileId], password);
}

export function retryInputIds(
  payload: RetryPayload,
  forFileId: string | null = null,
): string[] {
  const ids = payload.multiFile
    ? payload.fileIds
    : [
        forFileId && payload.fileIds.includes(forFileId)
          ? forFileId
          : payload.fileIds[0],
      ];
  return ids.filter(isUsableId);
}

export async function retryWithPassword(
  payload: RetryPayload,
  password: string,
  forFileId: string | null = null,
): Promise<RetryOutcome> {
  if (!payload.endpoint) {
    return { ok: false, reason: "notRetryable", message: null };
  }

  return postDocuments(
    payload.endpoint,
    payload.params,
    retryInputIds(payload, forFileId),
    password,
  );
}

export async function retryWithFiles(
  payload: RetryPayload,
  files: File[],
): Promise<RetryOutcome> {
  if (!payload.endpoint) {
    return { ok: false, reason: "notRetryable", message: null };
  }
  if (files.length === 0) {
    return { ok: false, reason: "fileMissing", message: null };
  }
  return postFiles(payload.endpoint, payload.params, files, null);
}

async function postDocuments(
  endpoint: string,
  params: Record<string, unknown>,
  requestedFileIds: (string | null | undefined)[],
  password: string | null,
): Promise<RetryOutcome> {
  const fileIds = requestedFileIds.filter(isUsableId);
  let files: File[] = [];
  try {
    files = await fileStorage.getHVHFiles(fileIds as FileId[]);
  } catch {
    files = [];
  }

  if (files.length === 0 || files.length !== fileIds.length) {
    return { ok: false, reason: "fileMissing", message: null };
  }

  return postFiles(endpoint, params, files.map(uploadableFile), password);
}

async function postFiles(
  endpoint: string,
  params: Record<string, unknown>,
  files: File[],
  password: string | null,
): Promise<RetryOutcome> {
  try {
    const formData = toFormData(params, files);
    if (password !== null) formData.append("password", password);
    const response = await apiClient.post<Blob>(endpoint, formData, {
      responseType: "blob",
    });
    return {
      ok: true,
      files: await asOutputFiles(
        response.data,
        filenameOf(response.headers, files[0].name),
      ),
    };
  } catch (error) {
    const said = await serverFailureOf(error);
    return { ok: false, reason: "serverMessage", ...said };
  }
}

async function asOutputFiles(
  blob: Blob,
  filename: string,
): Promise<RetryOutputFile[]> {
  if (await zipFileService.isZipResponse(blob)) {
    const extracted = await zipFileService.extractPdfFiles(
      new File([blob], filename),
    );
    if (extracted.success && extracted.extractedFiles.length > 0) {
      return extracted.extractedFiles.map((file) => ({
        blob: file,
        filename: file.name,
      }));
    }
  }
  return [{ blob, filename }];
}

function filenameOf(headers: unknown, fallback: string): string {
  const disposition = (headers as Record<string, unknown> | undefined)?.[
    "content-disposition"
  ];
  if (typeof disposition !== "string") return fallback;

  const encoded = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)?.[1];
  const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  const name = encoded ?? plain;
  if (!name) return fallback;

  try {
    return decodeURIComponent(name.trim().replace(/^"|"$/g, "")) || fallback;
  } catch {
    
    return name.trim().replace(/^"|"$/g, "") || fallback;
  }
}

function isUsableId(fileId: string | null | undefined): fileId is string {
  return typeof fileId === "string" && fileId.trim() !== "";
}

function toFormData(params: Record<string, unknown>, files: File[]): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) formData.append(key, asField(item));
    } else {
      formData.append(key, asField(value));
    }
  }

  for (const file of files) formData.append("fileInput", file);

  return formData;
}

function asField(value: unknown): string {
  return typeof value === "object" ? JSON.stringify(value) : `${value}`;
}

const MAX_PARAM_DEPTH = 20;

const TOO_DEEP = "[nested too deeply to store]";

function withoutSecrets(
  value: Record<string, unknown>,
): Record<string, unknown>;
function withoutSecrets(value: unknown): unknown;
function withoutSecrets(value: unknown): unknown {
  return prunedBelow(value, 0);
}

function containsSecret(value: unknown, depth = 0): boolean {
  if (depth >= MAX_PARAM_DEPTH) return false;
  if (Array.isArray(value)) {
    return value.some((item) => containsSecret(item, depth + 1));
  }
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(
    ([key, nested]) =>
      SECRET_FIELD.test(key) || containsSecret(nested, depth + 1),
  );
}

function prunedBelow(value: unknown, depth: number): unknown {
  if (depth >= MAX_PARAM_DEPTH) return TOO_DEEP;
  if (Array.isArray(value))
    return value.map((item) => prunedBelow(item, depth + 1));
  if (value === null || typeof value !== "object") return value;

  const kept: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_FIELD.test(key)) continue;
    kept[key] = prunedBelow(nested, depth + 1);
  }
  return kept;
}

async function serverFailureOf(
  error: unknown,
): Promise<{ message: string | null; errorCode: string | null }> {
  const body = (error as { response?: { data?: unknown } })?.response?.data;

  const text = body instanceof Blob ? await textOf(body) : body;
  if (typeof text === "string" && text.trim() !== "") {
    return { message: detailOf(text) ?? text, errorCode: errorCodeOf(text) };
  }

  const message = (error as { message?: unknown })?.message;
  return {
    message:
      typeof message === "string" && message.trim() !== "" ? message : null,
    errorCode: null,
  };
}

function textOf(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => resolve(null);
    reader.readAsText(blob);
  });
}

function detailOf(text: string): string | null {
  try {
    const body = JSON.parse(text) as { detail?: unknown; error?: unknown };
    const said = typeof body.detail === "string" ? body.detail : body.error;
    return typeof said === "string" && said.trim() !== "" ? said : null;
  } catch {
    return null;
  }
}

function errorCodeOf(text: string): string | null {
  try {
    const code = (JSON.parse(text) as { errorCode?: unknown }).errorCode;
    return typeof code === "string" && code.trim() !== "" ? code : null;
  } catch {
    return null;
  }
}

async function writeRecords(records: StoredRetryRecord[]): Promise<void> {
  const db = await indexedDBManager.openDatabase(RETRY_DB_CONFIG);

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Retry stash transaction aborted"));

    for (const record of records) store.put(record);

    const justWritten = new Set(records.map((record) => record.fileId));
    const all = store.getAll();
    all.onsuccess = () => {
      const stored = (all.result ?? []) as StoredRetryRecord[];
      const excess = stored.length - MAX_RETAINED_PAYLOADS;
      if (excess <= 0) return;
      stored
        // One multi-file failure writes a record per file under one recordedAt, so evicting by
        // time alone would drop arbitrary members of the batch that just landed. The fileId
        // breaks the tie, and this batch is exempt: it is the failure with a row on screen.
        .filter((record) => !justWritten.has(record.fileId))
        .sort(
          (a, b) =>
            a.recordedAt - b.recordedAt || a.fileId.localeCompare(b.fileId),
        )
        .slice(0, excess)
        .forEach((record) => store.delete(record.fileId));
    };
    all.onerror = () => reject(all.error);
  });
}

async function deleteRecord(fileId: string): Promise<void> {
  const db = await indexedDBManager.openDatabase(RETRY_DB_CONFIG);

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], "readwrite");
    transaction.objectStore(STORE_NAME).delete(fileId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Retry stash delete aborted"));
  });
}

async function readRecord(
  fileId: string,
): Promise<StoredRetryRecord | undefined> {
  const db = await indexedDBManager.openDatabase(RETRY_DB_CONFIG);

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], "readonly");
    const request = transaction.objectStore(STORE_NAME).get(fileId);
    request.onsuccess = () =>
      resolve(request.result as StoredRetryRecord | undefined);
    request.onerror = () => reject(request.error);
  });
}
