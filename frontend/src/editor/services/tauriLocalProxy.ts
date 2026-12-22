import { invoke } from "@tauri-apps/api/core";

let fastTransportUnavailable = false;

export function markFastTransportUnavailable(): void {
  fastTransportUnavailable = true;
}

function isLoopbackUrl(url: string): boolean {
  try {
    let host = new URL(url).hostname.toLowerCase();
    
    if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
    return (
      host === "localhost" ||
      host === "::1" ||
      /^127(?:\.\d{1,3}){3}$/.test(host) 
    );
  } catch {
    return false;
  }
}

export function shouldUseFastLocalTransport(
  url: string,
  responseType: string | undefined,
  data: unknown,
): boolean {
  if (fastTransportUnavailable) return false;
  if (!isLoopbackUrl(url)) return false;
  const hasBinaryUpload =
    typeof FormData !== "undefined" && data instanceof FormData;
  const wantsBinaryDownload =
    responseType === "blob" || responseType === "arraybuffer";
  return hasBinaryUpload || wantsBinaryDownload;
}

interface ProxyResponseMeta {
  status: number;
  statusText: string;
  headers: [string, string][];
}

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

const STRIP_RESPONSE_HEADERS = new Set([
  "content-length",
  "content-encoding",
  "transfer-encoding",
]);

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

export async function fetchViaLocalProxy(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: BodyInit | undefined,
  signal?: AbortSignal,
): Promise<Response> {
  if (signal?.aborted) throw abortError();

  const outHeaders: Record<string, string> = { ...headers };
  let bodyBytes = new Uint8Array(0);
  if (body !== undefined) {
    const probe = new Request("http://localhost/", { method: "POST", body });
    bodyBytes = new Uint8Array(await probe.arrayBuffer());

    const hasContentType = Object.keys(outHeaders).some(
      (h) => h.toLowerCase() === "content-type",
    );
    const contentType = probe.headers.get("content-type");
    if (contentType && !hasContentType) {
      outHeaders["Content-Type"] = contentType;
    }
  }

  const metaBytes = new TextEncoder().encode(
    JSON.stringify({ method, url, headers: Object.entries(outHeaders) }),
  );

  const frame = new Uint8Array(4 + metaBytes.length + bodyBytes.length);
  new DataView(frame.buffer).setUint32(0, metaBytes.length, false);
  frame.set(metaBytes, 4);
  frame.set(bodyBytes, 4 + metaBytes.length);

  const invokePromise = invoke<ArrayBuffer>("proxy_local_pdf_request", frame);

  const respBuf = signal
    ? await new Promise<ArrayBuffer>((resolve, reject) => {
        const onAbort = () => reject(abortError());
        signal.addEventListener("abort", onAbort, { once: true });
        invokePromise.then(
          (value) => {
            signal.removeEventListener("abort", onAbort);
            resolve(value);
          },
          (error) => {
            signal.removeEventListener("abort", onAbort);
            reject(error);
          },
        );
      })
    : await invokePromise;

  const respBytes = new Uint8Array(respBuf);
  const metaLen = new DataView(respBuf).getUint32(0, false);
  const respMeta: ProxyResponseMeta = JSON.parse(
    new TextDecoder().decode(respBytes.subarray(4, 4 + metaLen)),
  );
  const respBody = respBytes.subarray(4 + metaLen);

  const responseHeaders = respMeta.headers.filter(
    ([name]) => !STRIP_RESPONSE_HEADERS.has(name.toLowerCase()),
  );

  return new Response(
    NULL_BODY_STATUSES.has(respMeta.status) ? null : respBody,
    {
      status: respMeta.status,
      statusText: respMeta.statusText,
      headers: responseHeaders,
    },
  );
}
