

export const getFilenameFromHeaders = (
  contentDisposition: string = "",
): string | null => {
  const match = contentDisposition.match(
    /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/,
  );
  if (match && match[1]) {
    const filename = match[1].replace(/['"]/g, "");

    try {
      return decodeURIComponent(filename);
    } catch {
      
      return filename;
    }
  }
  return null;
};

export const createFileFromApiResponse = (
  responseData: BlobPart,
  headers: Record<string, unknown> | null | undefined,
  fallbackFilename: string,
): File => {
  const contentType =
    (headers?.["content-type"] as string | undefined) ||
    "application/octet-stream";
  const contentDisposition =
    (headers?.["content-disposition"] as string | undefined) || "";

  const filename =
    getFilenameFromHeaders(contentDisposition) || fallbackFilename;
  const blob = new Blob([responseData], { type: contentType });

  return new File([blob], filename, { type: contentType });
};
