export const SUPER_SEARCH_FOCUS_EVENT = "superSearch:focus";

export interface SuperSearchFocusDetail {
  
  scopeIds?: readonly string[];
}

export function openSuperSearch(scopeIds?: readonly string[]) {
  window.dispatchEvent(
    new CustomEvent<SuperSearchFocusDetail>(SUPER_SEARCH_FOCUS_EVENT, {
      detail: { scopeIds },
    }),
  );
}
