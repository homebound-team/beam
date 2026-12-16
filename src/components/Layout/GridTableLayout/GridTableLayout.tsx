import React, { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "src/components/Button";
import type { ButtonGroupButton } from "src/components/ButtonGroup";
import type { FilterDefs } from "src/components/Filters/types";
import { getActiveFilterCount } from "src/components/Filters/utils";
import type { HeaderAction } from "src/components/Headers/HeaderActions";
import {
  type GridTableBulkCta,
  GridTableLayoutActions,
} from "src/components/Layout/GridTableLayout/GridTableLayoutActions";
import { GridTableLayoutHost } from "src/components/Layout/GridTableLayout/GridTableLayoutHost";
import { QueryTable, type QueryTableProps } from "src/components/Layout/GridTableLayout/QueryTable";
import { useGridTableLayoutHost } from "src/components/Layout/GridTableLayout/useGridTableLayoutHost";
import { usePersistedTableView } from "src/components/Layout/GridTableLayout/usePersistedTableView";
import {
  type BaseQueryTableProps,
  type GridTablePropsWithRows,
  isGridTableProps,
} from "src/components/Layout/layoutTypes";
import { useModalContext } from "src/components/Modal/ModalContext";
import type { TableView } from "src/components/Table/components/ViewToggleButton";
import { GridTable } from "src/components/Table/GridTable";
import { GridTableApiImpl } from "src/components/Table/GridTableApi";
import type { GridTableEmptyStateProps } from "src/components/Table/GridTableEmptyState";
import { type GridStyle, type GridStyleDef, isGridStyleDef } from "src/components/Table/TableStyles";
import type { GridTableXss, Kinded } from "src/components/Table/types";
import { deriveColumnIds } from "src/components/Table/utils/columnNames";
import type { Only } from "src/Css";
import { useComputed } from "src/hooks/useComputed";
import { useFilter, type UseFilterProps } from "src/hooks/useFilter";
import { useGroupBy } from "src/hooks/useGroupBy";
import { useSessionStorage } from "src/hooks/useSessionStorage";
import { useContentInsetHandled } from "src/layouts/ContentInsetContext";
import { useTestIds } from "src/utils/useTestIds";
import { useDebouncedCallback } from "use-debounce";
import { StringParam, useQueryParams } from "use-query-params";

// GridTableLayout-specific query props extend the shared base with display extras.
type QueryTablePropsWithQuery<R extends Kinded, X extends Only<GridTableXss, X>, QData> = BaseQueryTableProps<
  R,
  X,
  QData
> & {
  emptyFallback?: string;
};

export type GridTableLayoutProps<
  F extends Record<string, unknown>,
  R extends Kinded,
  X extends Only<GridTableXss, X>,
  QData,
> = {
  tableProps: GridTablePropsWithRows<R, X> | QueryTablePropsWithQuery<R, X, QData>;
  layoutState?: ReturnType<typeof useGridTableLayoutState<F>>;
  /** Title for the empty state when the table has no data rows. */
  emptyFallback?: string;
  /** Inline buttons, icon buttons, and an optional overflow menu (`kind: "menu"`). */
  actions?: HeaderAction[];
  /**
   * A button group that switches between the table's views, e.g. Cost / Price. Mark the current view `active`.
   * Sits before the columns selector; in the mobile format it moves to the top of the columns menu, if there is one.
   */
  viewModeToggle?: ButtonGroupButton[];
  /** Shows "N Rows Selected · Clear" before the columns selector; Clear deselects every row. */
  selectionSummary?: boolean;
  /**
   * Shows "Edit N Rows · Clear" before the columns selector once rows are selected. The action passes the selected rows
   * to `onClick`; Clear deselects every row, then calls `onClear`. Replaces `selectionSummary` when both are set.
   * `disabled` blocks just the action, with an optional tooltip reason; Clear still works.
   */
  bulkCta?: GridTableBulkCta<R>;
  hideEditColumns?: boolean;
  /** When set, columns that share a name use one Edit Columns switch. */
  shareColumnVisibility?: boolean;
  /**
   * Every selectable data row ID for the current query, including rows not yet loaded, so a header select-all covers them.
   * See "Select all across pages" in `GridTableLayoutActions.mdx` for filter-change behavior.
   */
  allRowIds?: string[];
  /** When true, shows a view toggle button and renders the table with `as="card"` when in card view. */
  withCardView?: boolean;
  defaultView?: TableView;
  /**
   * Opt into the document-scroll detail pane (`useRightPane`). Width is fixed at 448px.
   * Only applies inside a document-scroll layout; hosts the pane around the table body only.
   */
  withRightPane?: boolean;
  /**
   * Scroll back to the top of the table when the filter or search changes, however it was changed (e.g. a summary
   * card outside the table calling `layoutState.setFilter`). Waits for a query table to finish loading the new rows.
   */
  scrollToTopOnFilterChange?: boolean;
  /** Opens the filter panel on first render, e.g. when the table needs a filter before it shows rows. Has no effect while the filters sit inline in the toolbar. */
  defaultFiltersExpanded?: boolean;
};

/**
 * A layout component that combines a table with a header, actions buttons, filters, and infinite scroll.
 *
 * This component can render either a `GridTable` or wrapped `QueryTable` based on the provided props:
 *
 * - For static data or custom handled loading states, use `rows` to pass in the data directly:
 * ```tsx
 * <GridTableLayout
 *   tableProps={{
 *     rows: [...],
 *     columns: [...],
 *   }}
 * />
 * ```
 *
 * - To take advantage of data/loading/error states directly from an Apollo query, use `query` and `createRows`:
 * ```tsx
 * <GridTableLayout
 *   tableProps={{
 *     query,
 *     createRows: (data) => [...],
 *     columns: [...],
 *   }}
 * />
 * ```
 */
function GridTableLayoutComponent<
  F extends Record<string, unknown>,
  R extends Kinded,
  X extends Only<GridTableXss, X>,
  QData,
>(props: GridTableLayoutProps<F, R, X, QData>) {
  const {
    tableProps,
    layoutState,
    actions,
    viewModeToggle,
    selectionSummary = false,
    bulkCta,
    hideEditColumns = false,
    shareColumnVisibility = false,
    withCardView,
    defaultView = "list",
    emptyFallback: layoutEmptyFallback,
    withRightPane,
    scrollToTopOnFilterChange = false,
    defaultFiltersExpanded = false,
    allRowIds,
  } = props;

  const tid = useTestIds(props);
  const host = useGridTableLayoutHost();
  const insetHandled = useContentInsetHandled();
  const includeColumnGutters = host.kind === "document-scroll" || host.kind === "modal";
  // Edit Columns needs a stable id on every column, so derive missing ones from the header
  const columns = useMemo(
    () => (hideEditColumns ? tableProps.columns : deriveColumnIds(tableProps.columns)),
    [tableProps.columns, hideEditColumns],
  );

  const hasHideableColumns = useMemo(() => {
    if (hideEditColumns) return false;
    validateColumns(columns);
    return columns.some((c) => c.canHide);
  }, [columns, hideEditColumns]);

  // Use user-provided API if available, otherwise create our own
  const api = useMemo<GridTableApiImpl<R>>(
    () => (tableProps.api as GridTableApiImpl<R>) ?? new GridTableApiImpl(),
    [tableProps.api],
  );
  const [view, setView] = usePersistedTableView(defaultView, !!withCardView);
  const clientSearch = layoutState?.search === "client" ? layoutState.searchString : undefined;
  const showTableActions = !!(
    layoutState?.filterDefs ||
    layoutState?.search ||
    hasHideableColumns ||
    withCardView ||
    actions?.length ||
    viewModeToggle?.length ||
    // Rendered before anything's selected, so the pill doesn't shift the table
    selectionSummary ||
    bulkCta
  );
  // Card render is driven by `view` alone so `defaultView="card"` works without `withCardView`
  // (which only controls whether the list/card toggle is shown).
  const isVirtualized = tableProps.as === "virtual" || view === "card";

  // Sync API changes back to persisted state when persistedColumns is provided
  const visibleColumnIds = useComputed(() => api.getVisibleColumnIds(), [api]);
  useEffect(() => {
    if (layoutState?.setVisibleColumnIds) {
      layoutState.setVisibleColumnIds(visibleColumnIds);
    }
  }, [visibleColumnIds, layoutState]);

  const visibleColumnsStorageKey = layoutState?.persistedColumnsStorageKey;

  const filterSearchProps = useMemo(
    () =>
      layoutState?.search
        ? { value: layoutState.searchInputValue, onChange: layoutState.setSearchInputValue }
        : undefined,
    [layoutState?.search, layoutState?.searchInputValue, layoutState?.setSearchInputValue],
  );

  const clearFilters = useCallback(() => layoutState?.clearFilters(), [layoutState]);

  const scrollToTopRef = useRef<(() => void) | undefined>(undefined);
  useScrollToTopOnFilterChange({
    enabled: scrollToTopOnFilterChange,
    layoutState,
    loading: isGridTableProps(tableProps) ? !!tableProps.loading : tableProps.query.loading,
    scrollToTopRef,
  });

  const emptyState = useMemo(
    () => composeEmptyState(tableProps, layoutState, layoutEmptyFallback, clearFilters),
    [layoutEmptyFallback, layoutState, tableProps, clearFilters],
  );

  const tableActionsEl = (
    <GridTableLayoutActions
      filterDefs={layoutState?.filterDefs}
      filter={layoutState?.filter}
      setFilter={layoutState?.setFilter}
      groupBy={layoutState?.groupBy}
      searchProps={filterSearchProps}
      hasHideableColumns={hasHideableColumns}
      columns={columns}
      shareColumnVisibility={shareColumnVisibility}
      api={api}
      withCardView={withCardView}
      view={view}
      setView={setView}
      clearFilters={clearFilters}
      actions={actions}
      viewModeToggle={viewModeToggle}
      selectionSummary={selectionSummary}
      bulkCta={bulkCta}
      defaultFiltersExpanded={defaultFiltersExpanded}
    />
  );

  const cardAs = view === "card" ? ("card" as const) : undefined;
  // White with a top border is the layout default. Remaining default styles may get applied via GridTable
  const tableStyle = useMemo(() => getDefaultStyle(tableProps.style, insetHandled), [tableProps.style, insetHandled]);

  const tableBody = (
    <>
      {isGridTableProps(tableProps) ? (
        <GridTable
          {...tableProps}
          columns={columns}
          {...(cardAs ? { as: cardAs } : {})}
          api={api}
          allRowIds={allRowIds}
          emptyState={emptyState}
          filter={clientSearch}
          style={tableStyle}
          stickyHeader
          disableColumnResizing={false}
          visibleColumnsStorageKey={visibleColumnsStorageKey}
          columnGutter={includeColumnGutters}
        />
      ) : (
        <QueryTable
          {...(tableProps as QueryTableProps<R, QData, X>)}
          columns={columns}
          {...(cardAs ? { as: cardAs } : {})}
          api={api}
          allRowIds={allRowIds}
          emptyState={emptyState}
          filter={clientSearch}
          style={tableStyle}
          stickyHeader
          disableColumnResizing={false}
          visibleColumnsStorageKey={visibleColumnsStorageKey}
          columnGutter={includeColumnGutters}
        />
      )}
    </>
  );

  return (
    <GridTableLayoutHost
      host={host}
      actions={showTableActions ? tableActionsEl : undefined}
      rightPane={withRightPane}
      isVirtualized={isVirtualized}
      testIds={tid}
      scrollToTopRef={scrollToTopRef}
    >
      {tableBody}
    </GridTableLayoutHost>
  );
}

export const GridTableLayout = React.memo(GridTableLayoutComponent) as typeof GridTableLayoutComponent;

/** Scrolls to the top of the table after the filter or search changes, once the new rows are on screen. */
function useScrollToTopOnFilterChange(opts: {
  enabled: boolean;
  layoutState: Pick<ReturnType<typeof useGridTableLayoutState>, "filter" | "searchString"> | undefined;
  loading: boolean;
  scrollToTopRef: RefObject<(() => void) | undefined>;
}) {
  const { enabled, layoutState, loading, scrollToTopRef } = opts;
  const { filter, searchString } = layoutState ?? {};
  const currentFiltersRef = useRef({ filter, searchString });
  useEffect(() => {
    const scrolledFor = currentFiltersRef.current;
    if (scrolledFor.filter === filter && scrolledFor.searchString === searchString) return;
    // Keep it in sync while disabled, so turning the prop on later doesn't scroll for an old change.
    if (!enabled) return void (currentFiltersRef.current = { filter, searchString });
    // Wait for the refetch, so we don't move the viewport while the old rows are still showing.
    if (loading) return;
    currentFiltersRef.current = { filter, searchString };
    scrollToTopRef.current?.();
  }, [enabled, filter, searchString, loading, scrollToTopRef]);
}

/**
 * Layout tables are white with a top border. A full `GridStyle` is left unchanged; a def can still override either.
 * An inset shell already borders the whole table, so the top-only border is skipped there.
 */
function getDefaultStyle(style: GridStyle | GridStyleDef | undefined, insetHandled: boolean): GridStyle | GridStyleDef {
  if (style !== undefined && !isGridStyleDef(style)) return style;
  return { allWhite: true, ...(!insetHandled && { bordered: "top" as const }), ...style };
}

// Force columns to have a name and id property for all our table layouts
function validateColumns(columns: readonly { id?: string; name?: string }[]): void {
  for (const col of columns) {
    if (!col.id || !col.name) {
      throw new Error(
        "Columns need an id and name when Edit Columns is enabled: use a string `header`, or set `name` (and `id`)",
      );
    }
  }
}

/**
 * A wrapper around standard filter, grouping, search, and column state hooks.
 * * `client` search will use the built-in grid table search functionality.
 * * `server` search will return `searchString` as a debounced search string to query the server.
 */
export function useGridTableLayoutState<F extends Record<string, unknown>>({
  filter: filterProps,
  persistedColumns,
  search,
  groupBy: maybeGroupBy,
}: {
  /** Filter definitions. Add a `storageKey` to persist them in session storage and the query string. */
  filter?: UseFilterProps<F>;
  persistedColumns?: { storageKey: string };
  search?: "client" | "server";
  groupBy?: Record<string, string>;
}) {
  const { filter, setFilter } = useFilter<F>({
    filterDefs: filterProps?.filterDefs ?? ({} as FilterDefs<F>),
    storageKey: filterProps?.storageKey,
  });
  const groupBy = useGroupBy(maybeGroupBy ?? { none: "none" });

  const { inModal } = useModalContext();
  // A modal table must not read or write the page's `search` query param.
  const syncsQueryString = !!search && !inModal;
  const [{ search: searchParam }, setQueryParams] = useQueryParams({ search: StringParam });
  const initialSearch = syncsQueryString ? searchParam || "" : "";
  // What the search box shows. It reaches `searchString` and `?search=` 300ms after the last keystroke.
  const [searchInputValue, setSearchInputValueState] = useState(initialSearch);
  const [searchString, setSearchStringState] = useState<string | undefined>(initialSearch);
  const applySearch = useDebouncedCallback((value: string | undefined) => {
    setSearchStringState(value);
    if (syncsQueryString) setQueryParams({ search: value || undefined }, "replaceIn");
  }, 300);
  const setSearchInputValue = useCallback(
    (value: string) => {
      setSearchInputValueState(value);
      applySearch(value);
    },
    [applySearch],
  );
  // Applies at once (`flush`), replacing typing that hasn't searched yet, e.g. a "clear filters" outside the layout
  const setSearchString = useCallback(
    (value: string | undefined) => {
      setSearchInputValueState(value ?? "");
      applySearch(value);
      applySearch.flush();
    },
    [applySearch],
  );

  const columnsFallback = "unset-columns";
  const [visibleColumnIds, setVisibleColumnIds] = useSessionStorage<string[] | undefined>(
    persistedColumns?.storageKey ?? columnsFallback,
    undefined,
  );

  const filteringActive = getActiveFilterCount(filter) > 0 || !!searchString;

  const clearFilters = useCallback(() => {
    setFilter({} as F);
    setSearchString("");
  }, [setFilter, setSearchString]);

  return {
    filter,
    setFilter,
    filterDefs: filterProps?.filterDefs,
    searchInputValue,
    setSearchInputValue,
    searchString,
    setSearchString,
    search,
    groupBy: maybeGroupBy ? groupBy : undefined,
    visibleColumnIds: persistedColumns ? visibleColumnIds : undefined,
    setVisibleColumnIds: persistedColumns ? setVisibleColumnIds : undefined,
    persistedColumnsStorageKey: persistedColumns?.storageKey,
    filteringActive,
    clearFilters,
  };
}

/** Composes the empty state for the table based on the table props and layout state.
 * By default the empty state assumes filters or search are the reason for the empty state.
 */
function composeEmptyState<F extends Record<string, unknown>, R extends Kinded, X extends Only<GridTableXss, X>, QData>(
  tableProps: GridTablePropsWithRows<R, X> | QueryTablePropsWithQuery<R, X, QData>,
  layoutState: ReturnType<typeof useGridTableLayoutState<F>> | undefined,
  layoutEmptyFallback: string | undefined,
  clearFilters: () => void,
): GridTableEmptyStateProps {
  const tableEmptyState = "emptyState" in tableProps ? tableProps.emptyState : undefined;
  const tableEmptyFallback = "emptyFallback" in tableProps ? tableProps.emptyFallback : undefined;

  const filteringActive = layoutState?.filteringActive ?? false;
  const filterEmptyDescription = "Try adjusting your search or filters.";

  return {
    illustration: tableEmptyState?.illustration,
    title: tableEmptyState?.title ?? tableEmptyFallback ?? layoutEmptyFallback,
    description: tableEmptyState?.description ?? (filteringActive ? filterEmptyDescription : undefined),
    actions:
      tableEmptyState?.actions ??
      (filteringActive && layoutState ? (
        <Button label="Clear Filters" variant="tertiary" onClick={clearFilters} data-testid="clearFilters" />
      ) : undefined),
  };
}
