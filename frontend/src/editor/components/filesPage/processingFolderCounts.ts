import { useQuery } from "@tanstack/react-query";
import { qk } from "@editor/query/keys";

export type ProcessingCounts = Record<string, number>;

type Lister = (recordId: string) => Promise<{ state: string }[]>;

const POLL_MS = 5000;

export function useProcessingFolderCounts(
  recordId: string,
  listFiles: Lister,
): ProcessingCounts | null {
  const { data } = useQuery({
    queryKey: qk.processingFolderCounts(recordId),
    queryFn: async () => {

      const files = await listFiles(recordId).catch(() => []);
      const counts: ProcessingCounts = {};
      for (const file of files)
        counts[file.state] = (counts[file.state] ?? 0) + 1;
      return counts;
    },
    refetchInterval: POLL_MS,
  });
  return data ?? null;
}
