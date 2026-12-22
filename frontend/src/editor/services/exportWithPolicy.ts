

import {
  downloadFile,
  type DownloadRequest,
  type DownloadResult,
} from "@editor/services/downloadService";
import { enforceExportPolicies } from "@editor/services/policyExport";

export async function downloadFileWithPolicy(
  request: DownloadRequest,
): Promise<DownloadResult> {

  const input =
    request.data instanceof File
      ? request.data
      : new File([request.data], request.filename, {
          type: request.data.type,
        });
  const [enforced] = await enforceExportPolicies([input], [request.fileId]);
  return downloadFile({ ...request, data: enforced ?? request.data });
}
