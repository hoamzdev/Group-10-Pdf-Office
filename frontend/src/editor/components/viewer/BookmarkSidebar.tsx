import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Box,
  Text,
  Loader,
  Stack,
  TextInput,
  NumberInput,
  Group,
} from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useFileContext } from "@editor/contexts/FileContext";
import { isHVHFile } from "@editor/types/fileContext";
import { createHVHFilesAndStubs } from "@editor/services/fileStubHelpers";
import { assertSignedPdfsEditable } from "@editor/services/pdfSessionUnlock";
import { writePdfBookmarks } from "@editor/utils/pdfBookmarks";
import { openExternalTab } from "@editor/platform/openExternalTab";
import { getExternalHref } from "@editor/utils/externalUrl";
import { PdfBookmarkObject, PdfActionType } from "@embedpdf/models";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { SidebarBase } from "@editor/components/viewer/SidebarBase";
import "@editor/components/viewer/BookmarkSidebar.css";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

interface BookmarkSidebarProps {
  visible: boolean;
  thumbnailVisible: boolean;
  documentCacheKey?: string;
  preloadCacheKeys?: string[];
}

type BookmarkNode = PdfBookmarkObject & { id: string };

interface BookmarkPayload {
  title: string;
  pageNumber: number;
  children: BookmarkPayload[];
}

type BookmarkCacheStatus = "idle" | "loading" | "success" | "error";

interface BookmarkCacheEntry {
  status: BookmarkCacheStatus;
  bookmarks: PdfBookmarkObject[] | null;
  error: string | null;
  lastFetched: number | null;
}

const createEntry = (
  overrides: Partial<BookmarkCacheEntry> = {},
): BookmarkCacheEntry => ({
  status: "idle",
  bookmarks: null,
  error: null,
  lastFetched: null,
  ...overrides,
});

const resolvePageNumber = (bookmark: PdfBookmarkObject): number | null => {
  const target = bookmark.target;
  if (!target) return null;

  if (target.type === "destination") {
    return target.destination.pageIndex + 1;
  }

  if (target.type === "action") {
    const action = target.action;
    if (
      action.type === PdfActionType.Goto ||
      action.type === PdfActionType.RemoteGoto
    ) {
      return action.destination?.pageIndex !== undefined
        ? action.destination.pageIndex + 1
        : null;
    }
  }

  return null;
};

const openBookmarkTarget = (rawUrl: string): void => {
  const href = getExternalHref(rawUrl);
  if (!href) {
    console.warn("[BookmarkSidebar] Blocked unsafe URL:", rawUrl);
    return;
  }
  void openExternalTab(href);
};

export const BookmarkSidebar = ({
  visible,
  thumbnailVisible,
  documentCacheKey,
  preloadCacheKeys = [],
}: BookmarkSidebarProps) => {
  const {
    bookmarkActions,
    scrollActions,
    hasBookmarkSupport,
    activeFileId,
    activeFileIndex,
    setActiveFileId,
    getScrollState,
    toggleBookmarkSidebar,
  } = useViewer();
  const { t } = useTranslation();
  const canEditBookmarks = true;
  const { selectors, actions: fileActions } = useFileContext();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddingBookmark, setIsAddingBookmark] = useState(false);
  const [newBookmarkTitle, setNewBookmarkTitle] = useState("");
  const [newBookmarkPage, setNewBookmarkPage] = useState<number>(1);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);
  const [addBookmarkError, setAddBookmarkError] = useState<string | null>(null);
  const [bookmarkSupport, setBookmarkSupport] = useState(() =>
    hasBookmarkSupport(),
  );
  const [activeEntry, setActiveEntry] = useState<BookmarkCacheEntry>(() =>
    createEntry(),
  );
  const cacheRef = useRef<Map<string, BookmarkCacheEntry>>(new Map());
  const [fetchNonce, setFetchNonce] = useState(0);
  const currentKeyRef = useRef<string | null>(documentCacheKey ?? null);

  useEffect(() => {
    currentKeyRef.current = documentCacheKey ?? null;
  }, [documentCacheKey]);

  useEffect(() => {
    if (bookmarkSupport) return;
    let cancelled = false;
    const id = setInterval(() => {
      if (!cancelled && hasBookmarkSupport()) {
        setBookmarkSupport(true);
        clearInterval(id);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [bookmarkSupport, hasBookmarkSupport]);

  useEffect(() => {
    setExpanded({});
    setSearchTerm("");

    if (!documentCacheKey) {
      setActiveEntry(createEntry());
      bookmarkActions.clearBookmarks();
      return;
    }

    const cached = cacheRef.current.get(documentCacheKey);
    if (cached) {
      setActiveEntry(cached);
      if (cached.status === "success") {
        bookmarkActions.setLocalBookmarks(cached.bookmarks ?? [], null);
      } else if (cached.status === "error") {
        bookmarkActions.setLocalBookmarks(
          cached.bookmarks ?? null,
          cached.error,
        );
      } else {
        bookmarkActions.clearBookmarks();
      }
    } else {
      setActiveEntry(createEntry());
      bookmarkActions.clearBookmarks();
    }
  }, [documentCacheKey, bookmarkActions]);

  useEffect(() => {
    const allowed = new Set<string>();
    if (documentCacheKey) {
      allowed.add(documentCacheKey);
    }
    preloadCacheKeys.forEach((key) => {
      if (key) {
        allowed.add(key);
      }
    });

    cacheRef.current.forEach((_entry, key) => {
      if (!allowed.has(key)) {
        cacheRef.current.delete(key);
      }
    });
  }, [documentCacheKey, preloadCacheKeys]);

  useEffect(() => {
    if (!bookmarkSupport || !documentCacheKey) return;

    const key = documentCacheKey;
    const cached = cacheRef.current.get(key);

    if (cached && cached.status === "success") {
      return;
    }

    let cancelled = false;

    const updateEntry = (entry: BookmarkCacheEntry) => {
      if (entry.status === "success" || entry.status === "error") {
        cacheRef.current.set(key, entry);
      }
      if (!cancelled && currentKeyRef.current === key) {
        setActiveEntry(entry);
      }
    };

    updateEntry(
      createEntry({
        status: "loading",
        bookmarks: cached?.bookmarks ?? null,
        lastFetched: cached?.lastFetched ?? null,
      }),
    );

    const fetchWithRetry = async () => {

      const maxAttempts = 30;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const result = await bookmarkActions.fetchBookmarks();
          if (result === null) {

            if (attempt === maxAttempts - 1) return [];
            await new Promise((resolve) => setTimeout(resolve, 50));
            continue;
          }
          return Array.isArray(result) ? result : [];
        } catch (error) {
          const message =
            error instanceof Error ? error.message.toLowerCase() : "";
          const notReady =
            message.includes("document") &&
            message.includes("not") &&
            message.includes("open");

          if (!notReady || attempt === maxAttempts - 1) {
            throw error;
          }

          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }
      return [];
    };

    fetchWithRetry()
      .then((bookmarks) => {
        if (cancelled) return;
        const entry = createEntry({
          status: "success",
          bookmarks,
          lastFetched: Date.now(),
        });
        updateEntry(entry);
        if (currentKeyRef.current === key) {
          bookmarkActions.setLocalBookmarks(bookmarks, null);
        }
      })
      .catch((error) => {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : t("viewer.bookmarks.loadFailed", "Failed to load bookmarks");
        const fallback = cacheRef.current.get(key);
        const entry = createEntry({
          status: "error",
          bookmarks: fallback?.bookmarks ?? null,
          error: message,
          lastFetched: fallback?.lastFetched ?? null,
        });
        updateEntry(entry);
        if (currentKeyRef.current === key) {
          bookmarkActions.setLocalBookmarks(null, message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bookmarkSupport, documentCacheKey, fetchNonce, bookmarkActions]);

  const requestReload = useCallback(() => {
    if (!documentCacheKey) return;
    cacheRef.current.delete(documentCacheKey);
    setActiveEntry(createEntry());
    bookmarkActions.clearBookmarks();
    setFetchNonce((value) => value + 1);
  }, [documentCacheKey, bookmarkActions]);

  const handleOpenAddBookmark = useCallback(() => {
    setAddBookmarkError(null);
    setNewBookmarkTitle("");

    const currentPage = getScrollState?.()?.currentPage ?? 1;
    setNewBookmarkPage(currentPage);
    setIsAddingBookmark(true);
  }, [getScrollState]);

  const handleCancelAddBookmark = useCallback(() => {
    setIsAddingBookmark(false);
    setAddBookmarkError(null);
    setNewBookmarkTitle("");
  }, []);

  const handleFallbackToTool = useCallback(() => {
    setAddBookmarkError(
      t(
        "viewer.bookmarks.editorOnly",
        "This document's bookmarks cannot be edited here.",
      ),
    );
    setIsAddingBookmark(false);
  }, [t]);

  const handleSubmitAddBookmark = useCallback(async () => {
    const title = newBookmarkTitle.trim();
    if (!title) {
      setAddBookmarkError(
        t(
          "viewer.bookmarks.bookmarkTitleRequired",
          "Bookmark title is required",
        ),
      );
      return;
    }

    const allFiles = selectors.getFiles();
    const resolvedFile = activeFileId
      ? allFiles.find((f) => isHVHFile(f) && f.fileId === activeFileId)
      : (allFiles[activeFileIndex] ?? allFiles[0]);
    const resolvedFileId =
      resolvedFile && isHVHFile(resolvedFile) ? resolvedFile.fileId : null;
    if (!resolvedFileId) {
      handleFallbackToTool();
      return;
    }
    const fileId = resolvedFileId;
    const file = selectors.getFile(fileId);
    const parentStub = selectors.getHVHFileStub(fileId);
    if (!file || !parentStub) {
      handleFallbackToTool();
      return;
    }

    setIsSavingBookmark(true);
    setAddBookmarkError(null);
    try {
      await assertSignedPdfsEditable(
        [file],
        "/api/v1/general/edit-table-of-contents",
        false,
      );

      const toPayload = (b: PdfBookmarkObject): BookmarkPayload => ({
        title: b.title ?? "",
        pageNumber: resolvePageNumber(b) ?? 1,
        children: (b.children ?? []).map(toPayload),
      });
      const existing = (activeEntry.bookmarks ?? []).map(toPayload);
      const bookmarkData = [
        ...existing,
        { title, pageNumber: newBookmarkPage, children: [] },
      ];

      const newFile = await writePdfBookmarks(file, bookmarkData);
      const { hvhFiles, stubs } = await createHVHFilesAndStubs(
        [newFile],
        parentStub,
        "read",
      );
      const outputFileIds = await fileActions.consumeFiles(
        [fileId],
        hvhFiles,
        stubs,
      );

      if (outputFileIds.length === 1) {
        setActiveFileId(outputFileIds[0]);
      }

      setIsAddingBookmark(false);
      setNewBookmarkTitle("");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t("viewer.bookmarks.saveFailed", "Failed to save bookmark");
      setAddBookmarkError(message);
    } finally {
      setIsSavingBookmark(false);
    }
  }, [
    newBookmarkTitle,
    newBookmarkPage,
    activeFileId,
    activeFileIndex,
    selectors,
    fileActions,
    setActiveFileId,
    activeEntry.bookmarks,
    handleFallbackToTool,
    t,
  ]);

  const bookmarksWithIds = useMemo(() => {
    const assignIds = (
      nodes: PdfBookmarkObject[],
      prefix = "root",
    ): BookmarkNode[] => {
      if (!Array.isArray(nodes)) {
        return [];
      }

      return nodes.map((node, index) => {
        const id = `${prefix}-${index}`;
        return {
          ...node,
          id,
          children: node.children ? assignIds(node.children, id) : undefined,
        };
      });
    };

    const bookmarks = Array.isArray(activeEntry.bookmarks)
      ? activeEntry.bookmarks
      : [];
    return assignIds(bookmarks);
  }, [activeEntry.bookmarks]);

  const currentStatus = activeEntry.status;
  const isLocalLoading = bookmarkSupport && currentStatus === "loading";
  const currentError =
    bookmarkSupport && currentStatus === "error" ? activeEntry.error : null;

  const toggleNode = (nodeId: string) => {
    setExpanded((prev) => ({
      ...prev,
      [nodeId]: !(prev[nodeId] ?? true),
    }));
  };

  const expandAll = useCallback(() => {
    const allExpanded: Record<string, boolean> = {};
    const expandRecursive = (nodes: BookmarkNode[]) => {
      nodes.forEach((node) => {
        if (node.children && node.children.length > 0) {
          allExpanded[node.id] = true;
          expandRecursive(node.children as BookmarkNode[]);
        }
      });
    };
    expandRecursive(bookmarksWithIds);
    setExpanded(allExpanded);
  }, [bookmarksWithIds]);

  const collapseAll = useCallback(() => {
    const allCollapsed: Record<string, boolean> = {};
    const collapseRecursive = (nodes: BookmarkNode[]) => {
      nodes.forEach((node) => {
        if (node.children && node.children.length > 0) {
          allCollapsed[node.id] = false;
          collapseRecursive(node.children as BookmarkNode[]);
        }
      });
    };
    collapseRecursive(bookmarksWithIds);
    setExpanded(allCollapsed);
  }, [bookmarksWithIds]);

  const handleBookmarkClick = (
    bookmark: PdfBookmarkObject,
    event: React.SyntheticEvent,
  ) => {
    const target = bookmark.target;
    if (target?.type === "action") {
      const action = target.action;
      if (action.type === PdfActionType.URI && action.uri) {
        event.preventDefault();
        openBookmarkTarget(action.uri);
        return;
      }
      if (action.type === PdfActionType.LaunchAppOrOpenFile && action.path) {
        event.preventDefault();
        openBookmarkTarget(action.path);
        return;
      }
    }

    const pageNumber = resolvePageNumber(bookmark);
    if (pageNumber) {
      scrollActions.scrollToPage(pageNumber);
    }
  };

  const filteredBookmarks = useMemo(() => {
    if (!searchTerm.trim()) return bookmarksWithIds;
    const term = searchTerm.trim().toLowerCase();

    const applyFilter = (nodeList: BookmarkNode[]): BookmarkNode[] => {
      const results: BookmarkNode[] = [];

      for (const node of nodeList) {
        const childMatches = node.children
          ? applyFilter(node.children as BookmarkNode[])
          : [];
        const matchesSelf = node.title?.toLowerCase().includes(term) ?? false;

        if (matchesSelf || childMatches.length > 0) {
          results.push({
            ...node,
            children: childMatches.length > 0 ? childMatches : node.children,
          });
        }
      }

      return results;
    };

    return applyFilter(bookmarksWithIds);
  }, [bookmarksWithIds, searchTerm]);

  const renderBookmarks = (nodes: BookmarkNode[], depth = 0) => {
    if (!nodes || !Array.isArray(nodes)) {
      return null;
    }

    return nodes.map((node, _index) => {
      if (!node || !node.id) {
        return null;
      }

      const hasChildren =
        Array.isArray(node.children) && node.children.length > 0;
      const isNodeExpanded = expanded[node.id] ?? true;

      const pageNumber = resolvePageNumber(node);

      return (
        <div
          key={node.id}
          className="bookmark-item-wrapper"
          style={{
            marginLeft: depth > 0 ? `${depth * 0.75}rem` : "0",
          }}
        >
          <div
            className={`bookmark-item ${pageNumber ? "bookmark-item--clickable" : ""}`}
            onClick={(event) => handleBookmarkClick(node, event)}
            role={pageNumber ? "button" : undefined}
            tabIndex={pageNumber ? 0 : undefined}
            onKeyDown={
              pageNumber
                ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleBookmarkClick(node, event);
                    }
                  }
                : undefined
            }
          >
            {hasChildren ? (
              <ActionIcon
                variant="tertiary"
                size="sm"
                className="bookmark-item__expand-icon"
                aria-label={
                  isNodeExpanded
                    ? t("common.collapse", "Collapse")
                    : t("common.expand", "Expand")
                }
                onClick={(event) => {
                  event.stopPropagation();
                  toggleNode(node.id);
                }}
              >
                <Icon
                  name={isNodeExpanded ? "chevron-up" : "chevron-down"}
                  size="1rem"
                />
              </ActionIcon>
            ) : (
              <span className="bookmark-item__dash">-</span>
            )}
            <div className="bookmark-item__content">
              <Text
                size="sm"
                fw={500}
                className={`bookmark-item__title ${privateContentClassName}`}
              >
                {node.title || t("viewer.bookmarks.untitled", "Untitled")}
              </Text>
              {pageNumber && (
                <Text size="xs" c="dimmed" className="bookmark-item__page">
                  {t("viewer.bookmarks.pageNumber", "Page {{page}}", {
                    page: pageNumber,
                  })}
                </Text>
              )}
            </div>
          </div>
          {hasChildren && isNodeExpanded && (
            <div className="bookmark-item__children">
              {renderBookmarks(node.children as BookmarkNode[], depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const isSearchActive = searchTerm.trim().length > 0;
  const hasBookmarks = bookmarksWithIds.length > 0;
  const showBookmarkList =
    bookmarkSupport && documentCacheKey && filteredBookmarks.length > 0;
  const showEmptyState =
    bookmarkSupport &&
    documentCacheKey &&
    !isLocalLoading &&
    !currentError &&
    currentStatus === "success" &&
    !hasBookmarks;
  const showSearchEmpty =
    bookmarkSupport &&
    documentCacheKey &&
    isSearchActive &&
    hasBookmarks &&
    filteredBookmarks.length === 0;
  const showNoDocument = bookmarkSupport && !documentCacheKey;

  if (!visible) {
    return null;
  }
  const expandCollapseActions =
    bookmarkSupport && bookmarksWithIds.length > 0 ? (
      <>
        {Object.values(expanded).some((val) => val === false) ? (
          <ActionIcon
            variant="tertiary"
            size="sm"
            onClick={expandAll}
            aria-label={t("viewer.bookmarks.expandAll", "Expand all bookmarks")}
            title={t("viewer.bookmarks.expandAll", "Expand all bookmarks")}
          >
            <Icon name="chevrons-up-down" size="1.1rem" />
          </ActionIcon>
        ) : (
          <ActionIcon
            variant="tertiary"
            size="sm"
            onClick={collapseAll}
            aria-label={t(
              "viewer.bookmarks.collapseAll",
              "Collapse all bookmarks",
            )}
            title={t("viewer.bookmarks.collapseAll", "Collapse all bookmarks")}
          >
            <Icon name="chevrons-down-up" size="1.1rem" />
          </ActionIcon>
        )}
      </>
    ) : null;

  return (
    <SidebarBase
      className="bookmark-sidebar"
      title={t("viewer.bookmarks.title", "Bookmarks")}
      icon={<Icon name="bookmark" />}
      side="left"
      rightOffset="0rem"
      visible={visible}
      onClose={toggleBookmarkSidebar}
      closeLabel={t("viewer.bookmarks.closeSidebar", "Close bookmarks sidebar")}
      headerActions={expandCollapseActions}
      searchTerm={searchTerm}
      searchPlaceholder={t(
        "viewer.bookmarks.searchPlaceholder",
        "Search bookmarks",
      )}
      onSearchChange={setSearchTerm}
    >
      {bookmarkSupport && showNoDocument && (
        <div className="sidebar-base__empty-state">
          <Text size="sm" c="dimmed" ta="center">
            {t(
              "viewer.bookmarks.noDocument",
              "Open a PDF to view its bookmarks.",
            )}
          </Text>
        </div>
      )}

      {bookmarkSupport && documentCacheKey && currentError && (
        <Stack gap="xs" align="center" className="sidebar-base__error">
          <Text size="sm" c="var(--color-red-dark)" ta="center">
            {currentError}
          </Text>
          <Button variant="secondary" size="sm" onClick={requestReload}>
            {t("common.retry", "Retry")}
          </Button>
        </Stack>
      )}

      {bookmarkSupport && documentCacheKey && isLocalLoading && (
        <Stack
          gap="md"
          align="center"
          c="dimmed"
          py="xl"
          className="sidebar-base__loading"
        >
          <Loader size="md" type="dots" />
          <Text size="sm" ta="center">
            {t("viewer.bookmarks.loading", "Loading bookmarks...")}
          </Text>
        </Stack>
      )}
      {showEmptyState && !isAddingBookmark && (
        <Stack align="center" gap="sm" py="lg">
          <Icon
            name="bookmark-plus"
            size="2rem"
            style={{ color: "var(--mantine-color-dimmed)" }}
          />
          <Text size="sm" c="dimmed" ta="center">
            {t("viewer.bookmarks.empty", "No bookmarks in this document")}
          </Text>
          {canEditBookmarks === true && (
            <Button
              variant="tertiary"
              size="sm"
              onClick={handleOpenAddBookmark}
              leftSection={<Icon name="plus" size="1rem" />}
            >
              {t("viewer.bookmarks.addBookmark", "Add bookmark")}
            </Button>
          )}
        </Stack>
      )}

      {isAddingBookmark && (
        <Box
          mb="sm"
          p="sm"
          data-testid="bookmark-add-form"
          style={{
            border: "1px solid var(--c-border-subtle)",
            borderRadius: 6,
            background: "var(--c-surface-raised, var(--mantine-color-gray-0))",
          }}
        >
          <Stack gap="xs">
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              {t("viewer.bookmarks.addBookmark", "Add bookmark")}
            </Text>
            <TextInput
              size="xs"
              className={privateContentClassName}
              placeholder={t(
                "viewer.bookmarks.bookmarkTitle",
                "Bookmark title",
              )}
              aria-label={t("viewer.bookmarks.bookmarkTitle", "Bookmark title")}
              value={newBookmarkTitle}
              onChange={(e) => setNewBookmarkTitle(e.currentTarget.value)}
              autoFocus
              disabled={isSavingBookmark}
            />
            <NumberInput
              size="xs"
              label={t("viewer.bookmarks.pageLabel", "Page")}
              min={1}
              clampBehavior="strict"
              value={newBookmarkPage}
              onChange={(v) =>
                setNewBookmarkPage(typeof v === "number" ? v : 1)
              }
              disabled={isSavingBookmark}
            />
            {addBookmarkError && (
              <Text size="xs" c="var(--color-red-dark)">
                {addBookmarkError}
              </Text>
            )}
            <Group justify="flex-end" gap="xs">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleCancelAddBookmark}
                disabled={isSavingBookmark}
              >
                {t("common.cancel", "Cancel")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={handleSubmitAddBookmark}
                loading={isSavingBookmark}
                disabled={!newBookmarkTitle.trim()}
              >
                {t("common.save", "Save")}
              </Button>
            </Group>
          </Stack>
        </Box>
      )}
      {showBookmarkList && (
        <>
          {canEditBookmarks === true && !isAddingBookmark && (
            <Button
              variant="tertiary"
              size="sm"
              fullWidth
              justify="start"
              onClick={handleOpenAddBookmark}
              leftSection={<Icon name="plus" size="0.9rem" />}
              style={{ marginBottom: "var(--space-xs)" }}
            >
              {t("viewer.bookmarks.addBookmark", "Add bookmark")}
            </Button>
          )}
          <div className="bookmark-list">
            {renderBookmarks(filteredBookmarks)}
          </div>
        </>
      )}

      {showSearchEmpty && (
        <div className="sidebar-base__empty-state">
          <Text size="sm" c="dimmed" ta="center">
            {t(
              "viewer.bookmarks.noSearchResults",
              "No bookmarks match your search",
            )}
          </Text>
        </div>
      )}
    </SidebarBase>
  );
};
