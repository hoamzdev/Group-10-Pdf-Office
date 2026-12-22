import { useConnectionMode } from "@editor/hooks/useConnectionMode";

export function useConnectedServer(): boolean {
  return useConnectionMode() === "selfhosted";
}
