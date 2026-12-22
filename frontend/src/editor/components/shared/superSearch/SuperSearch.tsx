import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Text } from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { Chip } from "@editor/ui/Chip";
import { TextInput } from "@editor/components/shared/TextInput";
import { isMacLike } from "@editor/utils/hotkeys";
import { useIsMobile } from "@editor/hooks/useIsMobile";
import {
  useSuperSearch,
  SuperSearchResult,
  type SuperSearchQueryOptions,
  type SuperSearchScope,
  type UseSuperSearchResult,
} from "@editor/hooks/useSuperSearch";
import {
  parseSuperSearchQuery,
  rebuildSuperSearchQuery,
} from "@editor/components/shared/superSearch/superSearchFilters";
import {
  SUPER_SEARCH_FOCUS_EVENT,
  type SuperSearchFocusDetail,
} from "@editor/components/shared/superSearch/openSuperSearch";
import "@editor/components/shared/superSearch/SuperSearch.css";

import { Icon } from "@editor/ui/Icon";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";
import { privateClassNameIf } from "@editor/components/shared/privateClassNameIf";

const COLLAPSED_GROUP_SIZE = 5;

interface DropdownRect {
  top: number;
  left: number;
  width: number;
}

interface SuperSearchSection {
  key: string;
  label?: string;
  groups: UseSuperSearchResult["groups"];
}

interface SuperSearchProps {
  
  useResults?: (
    query: string,
    active: boolean,
    options?: SuperSearchQueryOptions,
  ) => UseSuperSearchResult;
  
  inputId?: string;
  
  scopes?: readonly SuperSearchScope[];
  
  dropdownMinWidth?: number;
  
  dropdownClassName?: string;
}

export default function SuperSearch({
  useResults = useSuperSearch,
  inputId = "super-search-input",
  scopes = [],
  dropdownMinWidth = 760,
  dropdownClassName,
}: SuperSearchProps = {}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [rect, setRect] = useState<DropdownRect | null>(null);
  const [manualScopeIds, setManualScopeIds] = useState<string[]>([]);
  const [collapsedSectionKeys, setCollapsedSectionKeys] = useState<string[]>(
    [],
  );
  
  const [expandedGroupKeys, setExpandedGroupKeys] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const highlightKeyRef = useRef<string | null>(null);

  const useResultsHook = useRef(useResults).current;
  const parsedQuery = useMemo(
    () => parseSuperSearchQuery(query, scopes),
    [query, scopes],
  );
  const effectiveScopeIds = useMemo(
    () =>
      Array.from(new Set([...parsedQuery.prefixedScopeIds, ...manualScopeIds])),
    [manualScopeIds, parsedQuery.prefixedScopeIds],
  );
  const activeScopeIds = useMemo(
    () => new Set(effectiveScopeIds),
    [effectiveScopeIds],
  );
  const { groups, flatResults, loadingFiles } = useResultsHook(
    parsedQuery.query,
    open,
    effectiveScopeIds.length > 0 ? { scopeIds: effectiveScopeIds } : undefined,
  );

  const trimmed = parsedQuery.query.trim();
  const hasQuery = trimmed.length > 0;

  const listboxId = `${inputId}-listbox`;
  const optionId = useCallback(
    (index: number) => `${inputId}-option-${index}`,
    [inputId],
  );

  const sections = useMemo<SuperSearchSection[]>(() => {
    const out: SuperSearchSection[] = [];

    for (const group of groups) {
      const current = out[out.length - 1];
      if (current && current.label === group.sectionLabel) {
        current.groups.push(group);
        continue;
      }

      out.push({
        key: group.sectionLabel ?? group.id,
        label: group.sectionLabel,
        groups: [group],
      });
    }

    return out;
  }, [groups]);

  const visibleSections = useMemo(
    () =>
      sections.map((section) => ({
        ...section,
        collapsed:
          section.label != null && collapsedSectionKeys.includes(section.key),
      })),
    [collapsedSectionKeys, sections],
  );

  const visibleCountFor = useCallback(
    (group: UseSuperSearchResult["groups"][number]) =>
      expandedGroupKeys.includes(group.id) ||
      group.results.length <= COLLAPSED_GROUP_SIZE + 1
        ? group.results.length
        : COLLAPSED_GROUP_SIZE,
    [expandedGroupKeys],
  );

  const visibleFlatResults = useMemo(
    () =>
      visibleSections.flatMap((section) =>
        section.collapsed
          ? []
          : section.groups.flatMap((group) =>
              group.results.slice(0, visibleCountFor(group)),
            ),
      ),
    [visibleSections, visibleCountFor],
  );

  const flatIndexByKey = useMemo(
    () => new Map(visibleFlatResults.map((result, i) => [result.key, i])),
    [visibleFlatResults],
  );

  const moveHighlight = useCallback(
    (index: number) => {
      setHighlight(index);
      highlightKeyRef.current = visibleFlatResults[index]?.key ?? null;
    },
    [visibleFlatResults],
  );

  useEffect(() => {
    const key = highlightKeyRef.current;
    if (key) {
      const index = visibleFlatResults.findIndex((r) => r.key === key);
      if (index >= 0) {
        setHighlight(index);
        return;
      }
    }
    highlightKeyRef.current = null;
    setHighlight(0);
  }, [visibleFlatResults]);

  const close = useCallback(() => {
    setOpen(false);
    setHighlight(0);
    setManualScopeIds([]);
    setCollapsedSectionKeys([]);
    setExpandedGroupKeys([]);
    setQuery((current) => parseSuperSearchQuery(current, scopes).query);
  }, [scopes]);

  const updateRect = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const viewportPadding = 8;
    const width = Math.min(
      Math.max(r.width, dropdownMinWidth ?? r.width),
      window.innerWidth - viewportPadding * 2,
    );
    const centeredLeft = r.left - (width - r.width) / 2;
    const left = Math.min(
      Math.max(viewportPadding, centeredLeft),
      window.innerWidth - width - viewportPadding,
    );
    setRect({ top: r.bottom + 6, left, width });
  }, [dropdownMinWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updateRect();
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, updateRect]);

  const selectResult = useCallback(
    (result: SuperSearchResult | undefined) => {
      if (!result) return;
      void result.onSelect();
      setQuery("");
      close();
      inputRef.current?.blur();
    },
    [close],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {

      const combo = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
      if (!combo || e.code !== "KeyK") return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="dialog"]')) return;
      e.preventDefault();
      setOpen(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    const onFocusRequest = (e: Event) => {
      const input = inputRef.current;
      if (!input || input.offsetParent === null) return;
      const detail: SuperSearchFocusDetail | null =
        e instanceof CustomEvent ? e.detail : null;
      if (detail?.scopeIds) setManualScopeIds([...detail.scopeIds]);
      setOpen(true);

      const grab = () => {
        if (document.activeElement === input) return;
        input.focus();
        input.select();
      };

      grab();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          grab();

          input.addEventListener("focusout", grab, { once: true });
          window.setTimeout(
            () => input.removeEventListener("focusout", grab),
            250,
          );
        }),
      );
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(SUPER_SEARCH_FOCUS_EVENT, onFocusRequest);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(SUPER_SEARCH_FOCUS_EVENT, onFocusRequest);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    document
      .getElementById(optionId(highlight))
      ?.scrollIntoView({ block: "nearest" });
  }, [open, highlight, optionId]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [open, close]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {

    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      moveHighlight(
        visibleFlatResults.length === 0
          ? 0
          : (highlight + 1) % visibleFlatResults.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlight(
        visibleFlatResults.length === 0
          ? 0
          : (highlight - 1 + visibleFlatResults.length) %
              visibleFlatResults.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectResult(visibleFlatResults[highlight]);
    } else if (e.key === "Escape") {
      e.preventDefault();

      e.stopPropagation();
      if (hasQuery) {
        setQuery("");
      } else {
        close();
        inputRef.current?.blur();
      }
    }
  };

  const isMobile = useIsMobile();
  const shortcutHint = useMemo(() => (isMacLike() ? "⌘K" : "Ctrl+K"), []);

  const toggleScope = useCallback(
    (scopeId: string) => {
      if (scopeId === "__all__") {
        setManualScopeIds([]);
        if (parsedQuery.prefixTokens.length > 0) {
          setQuery(parsedQuery.query);
        }
        inputRef.current?.focus();
        return;
      }

      const hasPrefix = parsedQuery.prefixedScopeIds.includes(scopeId);
      if (hasPrefix) {
        setManualScopeIds((current) => current.filter((id) => id !== scopeId));
        const remainingPrefixScopeIds = new Set(
          parsedQuery.prefixedScopeIds.filter((id) => id !== scopeId),
        );
        setQuery(rebuildSuperSearchQuery(parsedQuery, remainingPrefixScopeIds));
        inputRef.current?.focus();
        return;
      }

      setManualScopeIds((current) =>
        current.includes(scopeId)
          ? current.filter((id) => id !== scopeId)
          : [...current, scopeId],
      );
      inputRef.current?.focus();
    },
    [parsedQuery],
  );

  const showNoResults =
    open &&
    !loadingFiles &&
    flatResults.length === 0 &&
    (hasQuery || scopes.length > 0);

  const toggleSection = useCallback((sectionKey: string) => {
    setCollapsedSectionKeys((current) =>
      current.includes(sectionKey)
        ? current.filter((key) => key !== sectionKey)
        : [...current, sectionKey],
    );
    inputRef.current?.focus();
  }, []);

  const toggleGroupExpanded = useCallback((groupId: string) => {
    setExpandedGroupKeys((current) =>
      current.includes(groupId)
        ? current.filter((id) => id !== groupId)
        : [...current, groupId],
    );
    inputRef.current?.focus();
  }, []);

  const scopeFilters =
    scopes.length > 0 ? (
      <div
        className="super-search-filters"
        aria-label={t("superSearch.filtersAriaLabel", "Search filters")}
      >
        <Chip
          size="sm"
          accent={activeScopeIds.size === 0 ? "default" : "neutral"}
          variant={activeScopeIds.size === 0 ? "primary" : "secondary"}
          aria-pressed={activeScopeIds.size === 0}
          onClick={() => toggleScope("__all__")}
        >
          {t("superSearch.all", "All")}
        </Chip>
        {scopes.map((scope) => {
          const active = activeScopeIds.has(scope.id);
          return (
            <Chip
              key={scope.id}
              size="sm"
              accent={active ? "default" : "neutral"}
              variant={active ? "primary" : "secondary"}
              aria-pressed={active}
              onClick={() => toggleScope(scope.id)}
            >
              {scope.label}
            </Chip>
          );
        })}
      </div>
    ) : null;

  const dropdown =
    open && rect ? (
      <div
        ref={dropdownRef}
        id={listboxId}
        className={`super-search-dropdown${
          dropdownClassName ? ` ${dropdownClassName}` : ""
        }`}
        role="listbox"
        style={{ top: rect.top, left: rect.left, width: rect.width }}
        
        onMouseDown={(e) => e.preventDefault()}
      >
        {scopeFilters}

        {!hasQuery && scopes.length === 0 && (
          <div className="super-search-empty">
            {t("superSearch.hint", "Type to search")}
          </div>
        )}

        {showNoResults && (
          <div className="super-search-empty">
            {t("search.noResults", "No results found")}
          </div>
        )}

        {hasQuery &&
          visibleSections.map((section) => (
            <div key={section.key} className="super-search-section">
              {section.label && (
                <div className="super-search-section-header">
                  <Button
                    className="super-search-section-toggle"
                    variant="quiet"
                    aria-expanded={!section.collapsed}
                    onClick={() => toggleSection(section.key)}
                    rightSection={
                      <span
                        className={`super-search-section-chevron${
                          section.collapsed
                            ? " super-search-section-chevron--collapsed"
                            : ""
                        }`}
                        aria-hidden="true"
                      >
                        <Icon name="chevron-down" size="1rem" />
                      </span>
                    }
                  >
                    <span className="super-search-section-label">
                      {section.label}
                    </span>
                  </Button>
                </div>
              )}
              {!section.collapsed && (
                <div className="super-search-section-body">
                  {section.groups.map((group) => {
                    const shownCount = visibleCountFor(group);
                    const hiddenCount = group.results.length - shownCount;

                    const expandable =
                      group.results.length > COLLAPSED_GROUP_SIZE + 1;
                    return (
                      <div
                        key={group.id}
                        className="super-search-group"
                        role="group"
                        aria-label={group.label}
                      >
                        {/* A lone group repeating its section's name reads as a
                            duplicate header — the section title covers it. */}
                        {group.label !== section.label && (
                          <div
                            className="super-search-group-label"
                            aria-hidden="true"
                          >
                            {group.label}
                          </div>
                        )}
                        <div className="super-search-group-results">
                          {group.results.slice(0, shownCount).map((result) => {
                            const index = flatIndexByKey.get(result.key) ?? -1;
                            const active = index === highlight;
                            return (
                              <Button
                                key={result.key}
                                id={optionId(index)}
                                type="button"
                                variant="quiet"
                                justify="start"
                                fullWidth
                                role="option"
                                aria-selected={active}
                                className={`super-search-item${active ? " active" : ""}`}
                                onMouseEnter={() => moveHighlight(index)}
                                onClick={() => selectResult(result)}
                              >
                                <span className="super-search-item-icon">
                                  {result.icon ?? (
                                    <Icon
                                      name={result.iconName ?? "search"}
                                      size="1.1rem"
                                    />
                                  )}
                                </span>
                                <span
                                  className={privateClassNameIf(
                                    result.privateContent,
                                    "super-search-item-text",
                                  )}
                                >
                                  <span className="super-search-item-title">
                                    {result.title}
                                  </span>
                                  {result.subtitle && (
                                    <Text size="xs" c="dimmed" lineClamp={1}>
                                      {result.subtitle}
                                    </Text>
                                  )}
                                </span>
                              </Button>
                            );
                          })}
                        </div>
                        {expandable && (
                          <Button
                            type="button"
                            variant="quiet"
                            justify="start"
                            className="super-search-show-more"
                            onClick={() => toggleGroupExpanded(group.id)}
                          >
                            {hiddenCount > 0
                              ? t(
                                  "superSearch.showMore",
                                  "Show {{count}} more",
                                  { count: hiddenCount },
                                )
                              : t("superSearch.showLess", "Show less")}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
      </div>
    ) : null;

  return (
    <div className="super-search" ref={containerRef} onKeyDown={handleKeyDown}>
      <div className="super-search-input-row">
        <TextInput
          id={inputId}
          name={inputId}
          ref={inputRef}
          className={privateContentClassName}
          value={query}
          onChange={setQuery}
          placeholder={
            isMobile
              ? t("superSearch.placeholderShort", "Search")
              : t("superSearch.placeholder", "Search HVH PDF")
          }
          icon={<Icon name="search" size="1.1rem" />}
          autoComplete="off"
          role="combobox"
          aria-label={t("superSearch.ariaLabel", "Super search")}
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && visibleFlatResults[highlight]
              ? optionId(highlight)
              : undefined
          }
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
        />
        {!open && !hasQuery && (
          <kbd className="super-search-kbd" aria-hidden="true">
            {shortcutHint}
          </kbd>
        )}
      </div>
      {dropdown && createPortal(dropdown, document.body)}
    </div>
  );
}
