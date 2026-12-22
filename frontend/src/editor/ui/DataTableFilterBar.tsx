import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";
import { Chip } from "@editor/ui/Chip";
import { Dropdown } from "@editor/ui/Dropdown";
import { Icon } from "@editor/ui/Icon";
import { Input } from "@editor/ui/Input";
import "@editor/ui/DataTableFilterBar.css";
import { PrivateContent } from "@editor/components/shared/PrivateContent";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";
import { privateClassNameIf } from "@editor/components/shared/privateClassNameIf";

export interface DataTableFacet<T> {
  key: string;
  
  label: string;
  
  getValue: (row: T) => string | null | undefined;
  
  formatValue?: (value: string) => string;
  
  privateContent?: boolean;
}

export interface DataTableFacetOption {
  value: string;
  label: string;
  count: number;
}

export interface DataTableFacetView {
  key: string;
  label: string;
  options: DataTableFacetOption[];
  privateContent?: boolean;
}

export interface DataTableFilterBarProps {
  facets: DataTableFacetView[];
  
  selected: Record<string, string[]>;
  onToggle: (facetKey: string, value: string) => void;
  onClearAll: () => void;
  
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  
  trailing?: ReactNode;
}

export interface UseDataTableFiltersResult<T> {
  
  rows: T[];
  
  filterBar: DataTableFilterBarProps;
}

export function useDataTableFilters<T>({
  rows,
  facets,
  searchText,
  searchPlaceholder,
}: {
  rows: T[];
  facets: DataTableFacet<T>[];
  
  searchText?: (row: T) => string;
  
  searchPlaceholder?: string;
}): UseDataTableFiltersResult<T> {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [query, setQuery] = useState("");

  const derived = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesSearch = (row: T) =>
      !q || !searchText || searchText(row).toLowerCase().includes(q);
    const matchesFacet = (row: T, facet: DataTableFacet<T>) => {
      const picks = selected[facet.key];
      if (!picks || picks.length === 0) return true;
      const value = facet.getValue(row);
      return value != null && picks.includes(value);
    };

    const filtered = rows.filter(
      (row) =>
        matchesSearch(row) && facets.every((facet) => matchesFacet(row, facet)),
    );

    const views: DataTableFacetView[] = facets.map((facet) => {
      
      const admitted = rows.filter(
        (row) =>
          matchesSearch(row) &&
          facets.every((f) => f.key === facet.key || matchesFacet(row, f)),
      );
      const counts = new Map<string, number>();
      for (const row of admitted) {
        const value = facet.getValue(row);
        if (value != null && value !== "") {
          counts.set(value, (counts.get(value) ?? 0) + 1);
        }
      }
      
      for (const value of selected[facet.key] ?? []) {
        if (!counts.has(value)) counts.set(value, 0);
      }
      const format = facet.formatValue ?? ((value: string) => value);
      const options = [...counts.entries()]
        .map(([value, count]) => ({ value, label: format(value), count }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
      return {
        key: facet.key,
        label: facet.label,
        options,
        privateContent: facet.privateContent,
      };
    });

    return { filtered, views };
  }, [rows, facets, selected, query, searchText]);

  const onToggle = (facetKey: string, value: string) =>
    setSelected((prev) => {
      const current = prev[facetKey] ?? [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [facetKey]: next };
    });

  return {
    rows: derived.filtered,
    filterBar: {
      facets: derived.views,
      selected,
      onToggle,
      onClearAll: () => setSelected({}),
      search: searchText
        ? { value: query, onChange: setQuery, placeholder: searchPlaceholder }
        : undefined,
    },
  };
}

function SearchGlyph() {
  return <Icon name="search" size={15} strokeWidth={2} />;
}

function CaretGlyph() {
  return <Icon name="chevron-down" size={12} strokeWidth={2} />;
}

function CheckGlyph() {
  return <Icon name="check" size={11} strokeWidth={3} />;
}

export function DataTableFilterBar({
  facets,
  selected,
  onToggle,
  onClearAll,
  search,
  trailing,
}: DataTableFilterBarProps) {
  const { t } = useTranslation();

  const active = facets.flatMap((facet) =>
    (selected[facet.key] ?? []).map((value) => ({
      facet,
      value,
      label:
        facet.options.find((option) => option.value === value)?.label ?? value,
    })),
  );

  return (
    <div className="sui-dtfb">
      <div className="sui-dtfb__row">
        {search && (
          <Input
            className={`sui-dtfb__search ${privateContentClassName}`}
            inputSize="sm"
            leadingIcon={<SearchGlyph />}
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder ?? t("common.search", "Search")}
            aria-label={search.placeholder ?? t("common.search", "Search")}
          />
        )}
        {facets.map((facet) => {
          const picked = selected[facet.key] ?? [];
          return (
            <Dropdown.Root key={facet.key} align="start">
              <Dropdown.Trigger>
                <Button
                  variant="secondary"
                  size="sm"
                  className={
                    picked.length > 0
                      ? "sui-dtfb__facet sui-dtfb__facet--active"
                      : "sui-dtfb__facet"
                  }
                  rightSection={<CaretGlyph />}
                >
                  {facet.label}
                  {picked.length > 0 && (
                    <span className="sui-dtfb__facet-count">
                      {picked.length}
                    </span>
                  )}
                </Button>
              </Dropdown.Trigger>
              <Dropdown.Menu width={240} className="sui-dtfb__menu">
                {facet.options.length === 0 ? (
                  <div className="sui-dtfb__no-options">
                    {t("common.filterEmpty", "Nothing to filter on")}
                  </div>
                ) : (
                  facet.options.map((option) => {
                    const checked = picked.includes(option.value);
                    return (
                      
                      <button
                        key={option.value}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={checked}
                        className="sui-dtfb__option"
                        onClick={() => onToggle(facet.key, option.value)}
                      >
                        <span
                          className={
                            checked
                              ? "sui-dtfb__box sui-dtfb__box--checked"
                              : "sui-dtfb__box"
                          }
                          aria-hidden
                        >
                          {checked && <CheckGlyph />}
                        </span>
                        <span
                          className={privateClassNameIf(
                            facet.privateContent,
                            "sui-dtfb__option-label",
                          )}
                        >
                          {option.label}
                        </span>
                        <span className="sui-dtfb__option-count">
                          {option.count}
                        </span>
                      </button>
                    );
                  })
                )}
              </Dropdown.Menu>
            </Dropdown.Root>
          );
        })}
        {trailing && <div className="sui-dtfb__trailing">{trailing}</div>}
      </div>

      {active.length > 0 && (
        <div className="sui-dtfb__active">
          {active.map(({ facet, value, label }) => (
            <Chip
              key={`${facet.key}:${value}`}
              size="sm"
              showDot={false}
              onRemove={() => onToggle(facet.key, value)}
            >
              {facet.label}:{" "}
              <PrivateContent enabled={Boolean(facet.privateContent)}>
                {label}
              </PrivateContent>
            </Chip>
          ))}
          <Button variant="quiet" size="sm" onClick={onClearAll}>
            {t("common.clearFilters", "Clear filters")}
          </Button>
        </div>
      )}
    </div>
  );
}
