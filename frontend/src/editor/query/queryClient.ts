import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

export const baseQueryOptions: DefaultOptions["queries"] = {
  staleTime: 30_000,
  gcTime: 5 * 60_000,

  retry: (failureCount, error) => {
    const status = (error as { status?: number } | null)?.status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      return false;
    }
    return failureCount < 1;
  },
  networkMode: "always",
  refetchOnWindowFocus: false,
};

export function createAppQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: baseQueryOptions } });
}
