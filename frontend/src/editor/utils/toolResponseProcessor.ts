
import { getFilenameFromHeaders } from "@editor/utils/fileResponseUtils";

export type ResponseHandler = (
  blob: Blob,
  originalFiles: File[],
) => Promise<File[]> | File[];

export async function processResponse(
  blob: Blob,
  originalFiles: File[],
  filePrefix?: string,
  responseHandler?: ResponseHandler,
  responseHeaders?: Record<string, unknown>,
): Promise<File[]> {
  if (responseHandler) {
    const out = await responseHandler(blob, originalFiles);
    return Array.isArray(out) ? out : [out];
  }

  if (responseHeaders) {
    const contentDisposition = responseHeaders["content-disposition"] as
      | string
      | undefined;
    const backendFilename = getFilenameFromHeaders(contentDisposition);
    if (backendFilename) {
      const type =
        blob.type ||
        (responseHeaders["content-type"] as string | undefined) ||
        "application/octet-stream";
      return [new File([blob], backendFilename, { type })];
    }
    // If preserveBackendFilename was requested but no Content-Disposition header found,
    // fall back to default behavior (this handles cases where backend doesn't set the header)
  }

  const original = originalFiles[0]?.name ?? "result.pdf";
  
  const name = filePrefix ? `${filePrefix}${original}` : original;
  const type = blob.type || "application/octet-stream";

  return [
    new File([blob], name, {
      type,
      lastModified: Date.now(),
    }),
  ];
}
