import apiClient from "@editor/services/apiClient";

export type DeleteScope = "device" | "cloud" | "everywhere";

export async function deleteServerFile(remoteId: number): Promise<void> {
  try {
    await apiClient.delete(`/api/v1/storage/files/${remoteId}`);
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response
      ?.status;
    if (status === 404) return; 
    throw err;
  }
}
