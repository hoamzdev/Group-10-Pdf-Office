

import { fileStorage } from "@editor/services/fileStorage";
import { extractPDFMetadata } from "@editor/services/pdfMetadataService";
import type { HVHFileStub } from "@editor/types/fileContext";

export const CLASSIFICATION_METADATA_KEY = "HVHPDFClassification";

const MAX_READ_BYTES = 25 * 1024 * 1024;

function parseLabelsEntry(value: string): string[] | null {
  const raw = JSON.parse(value) as Record<string, unknown>;
  const labels = Array.isArray(raw.labels)
    ? raw.labels.filter(
        (label): label is string =>
          typeof label === "string" && label.trim().length > 0,
      )
    : [];
  return labels.length > 0 ? labels : null;
}

export async function readClassificationLabelsFromFile(
  file: File,
): Promise<string[] | null> {
  try {
    const result = await extractPDFMetadata(file);
    if (!result.success) return null;
    const entry = result.metadata.customMetadata.find(
      (item) => item.key === CLASSIFICATION_METADATA_KEY,
    );
    return entry ? parseLabelsEntry(entry.value) : null;
  } catch {
    return null;
  }
}

export async function readStubClassificationLabels(
  stub: HVHFileStub,
): Promise<string[] | null> {
  if (stub.type && !stub.type.toLowerCase().includes("pdf")) return null;
  if (stub.size > MAX_READ_BYTES) return null;
  const file = await fileStorage.getHVHFile(stub.id).catch(() => null);
  if (!file) return null;
  return readClassificationLabelsFromFile(file);
}
