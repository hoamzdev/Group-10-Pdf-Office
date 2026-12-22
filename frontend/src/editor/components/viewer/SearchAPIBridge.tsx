import { useEffect, useState, useRef } from "react";
import { useSearch } from "@embedpdf/plugin-search/react";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useActiveDocumentId } from "@editor/components/viewer/useActiveDocumentId";
import { useDocumentReady } from "@editor/components/viewer/hooks/useDocumentReady";

interface SearchResult {
  pageIndex: number;
  rects: Array<{
    origin: { x: number; y: number };
    size: { width: number; height: number };
  }>;
}

export function SearchAPIBridge() {
  const activeDocumentId = useActiveDocumentId();
  const documentReady = useDocumentReady();

  if (!activeDocumentId || !documentReady) {
    return null;
  }

  return <SearchAPIBridgeInner documentId={activeDocumentId} />;
}

function SearchAPIBridgeInner({ documentId }: { documentId: string }) {
  const { provides: search } = useSearch(documentId);
  const { registerBridge, scrollActions } = useViewer();

  const searchRef = useRef(search);
  const isSearchingRef = useRef(false);
  const lastScrolledIndexRef = useRef<number | null>(null);

  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  const [localState, setLocalState] = useState({
    results: null as SearchResult[] | null,
    activeIndex: 0,
  });

  const subscriptionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    
    if (subscriptionRef.current) {
      subscriptionRef.current();
      subscriptionRef.current = null;
    }

    if (!search) return;

    subscriptionRef.current =
      search.onSearchResultStateChange?.((state) => {
        if (!state) return;

        const newState = {
          results: state.results || null,
          activeIndex: (state.activeResultIndex || 0) + 1, // Convert to 1-based index
        };

        setLocalState((prevState) => {
          
          if (
            prevState.results !== newState.results ||
            prevState.activeIndex !== newState.activeIndex
          ) {
            return newState;
          }
          return prevState;
        });
      }) ?? null;

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current();
        subscriptionRef.current = null;
      }
    };
  }, [search]);

  const localResults = localState.results;
  const localActiveIndex = localState.activeIndex;

  useEffect(() => {
    if (!localResults || localResults.length === 0) {
      lastScrolledIndexRef.current = null;
      return;
    }

    const activeResultIndex = localActiveIndex - 1; 
    if (
      activeResultIndex >= 0 &&
      activeResultIndex < localResults.length &&
      lastScrolledIndexRef.current !== activeResultIndex
    ) {
      const activeResult = localResults[activeResultIndex];
      if (activeResult) {
        const pageNumber = activeResult.pageIndex + 1; 
        scrollActions.scrollToPage(pageNumber);
        lastScrolledIndexRef.current = activeResultIndex;
      }
    }
  }, [localResults, localActiveIndex, scrollActions]);

  useEffect(() => {
    const currentSearch = searchRef.current;
    if (currentSearch) {
      registerBridge("search", {
        state: { results: localResults, activeIndex: localActiveIndex },
        api: {
          search: async (query: string) => {
            
            if (isSearchingRef.current) {
              return null;
            }

            if (!currentSearch?.startSearch || !currentSearch?.searchAllPages) {
              return null;
            }

            isSearchingRef.current = true;

            try {
              currentSearch.startSearch();
              const results = await currentSearch.searchAllPages(query);
              return results;
            } catch (error) {
              
              const abortLike = error as { type?: unknown; message?: unknown };
              if (
                abortLike.type === "abort" ||
                (typeof abortLike.message === "string" &&
                  abortLike.message.includes("abort"))
              ) {
                
                return null;
              }
              console.error("Search failed:", error);
              return null;
            } finally {
              isSearchingRef.current = false;
            }
          },
          clear: () => {
            try {
              if (currentSearch?.stopSearch) {
                currentSearch.stopSearch();
              }
            } catch (error) {
              console.warn("Error stopping search:", error);
            }
            setLocalState({ results: null, activeIndex: 0 });
          },
          next: () => {
            try {
              currentSearch?.nextResult?.();
            } catch (error) {
              console.warn("Error navigating to next result:", error);
            }
          },
          previous: () => {
            try {
              currentSearch?.previousResult?.();
            } catch (error) {
              console.warn("Error navigating to previous result:", error);
            }
          },
          goToResult: (index: number) => {
            try {
              currentSearch?.goToResult?.(index);
            } catch (error) {
              console.warn("Error going to result:", error);
            }
          },
        },
      });
    }

    return () => {
      registerBridge("search", null);
    };
  }, [localResults, localActiveIndex, registerBridge]);

  return null;
}
