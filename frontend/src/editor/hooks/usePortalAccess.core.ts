
export interface PortalAccessState {
  granted: boolean;
  settled: boolean;
}

export function usePortalAccessState(): PortalAccessState {
  return { granted: false, settled: true };
}

export function usePortalAccess(): boolean {
  return usePortalAccessState().granted;
}
