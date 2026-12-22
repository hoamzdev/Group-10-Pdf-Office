
export interface ProcessorSearchEntry {
  
  id: string;
  
  labelKey: string;
  labelFallback: string;
  
  path: string;
  
  externalUrl?: string;
  
  keywords?: string[];
}

export const PROCESSOR_SEARCH_INDEX: ProcessorSearchEntry[] = [];

export function isPortalEntityScopeAccessible(
  _scopeId: string,
  _isAdmin: boolean,
): boolean {
  return true;
}
