import { makeAutoObservable, observable, observableRef, reaction } from "mobx";
import React from "react";
import type { GridDataRow } from "src/components/Table/components/Row";
import type { GridSortConfig, OnRowSelect } from "src/components/Table/GridTable";
import type { GridTableApi } from "src/components/Table/GridTableApi";
import type { RowDragState } from "src/components/Table/rowDrag/RowDragState";
import { applyRowOrder, type DroppedRow, rowOrderKey } from "src/components/Table/rowDrag/rowDrop";
import type { Direction, GridColumnWithId, Kinded, PinnedState } from "src/components/Table/types";
import { firstContentControlPx, rowControlColumns, toLayoutColumns } from "src/components/Table/utils/columns";
import { ColumnStates } from "src/components/Table/utils/ColumnStates";
import type { RowState } from "src/components/Table/utils/RowState";
import { RowStates } from "src/components/Table/utils/RowStates";
import { sortFn } from "src/components/Table/utils/sortRows";
import { ASC, DESC, HEADER, KEPT_GROUP, reservedRowKinds } from "src/components/Table/utils/utils";

// A parent row can be partially selected when some children are selected/some aren't.
export type SelectedState = "checked" | "unchecked" | "partial";

/**
 * Stores the collapsed & selected state of rows.
 *
 * I.e. this implements "collapse parent" --> "hides children", and
 * "select parent" --> "select parent + children".
 *
 * There should be a single, stable `RowStateStore` instance per `GridTable`, so
 * that children don't have to re-render even as we incrementally add/remove rows
 * to the table (i.e. the top-level rows identity changes, but each row within it
 * may not).
 *
 * We use mobx ObservableSets/ObservableMaps to drive granular re-rendering of rows/cells
 * that need to change their toggle/select on/off in response to parent/child
 * changes.
 */
export class TableState<R extends Kinded> {
  private persistCollapse: string | undefined;
  // The current list of rows, basically a useRef.current. Only shallow reactive.
  private rows: GridDataRow<R>[] = [];
  // Latest `props.rows` before any optimistic drag reorder is applied.
  private propRows: GridDataRow<R>[] = [];
  // Pending optimistic drag order, held until `props.rows` changes order or the drop promise rejects.
  private optimisticOrder: { baseKey: string; order: DroppedRow[] } | undefined = undefined;
  // The current list of columns, basically a useRef.current. Only ref reactive.
  public columns: GridColumnWithId<R>[] = [];
  public readonly api: GridTableApi<R>;
  /** The `allRowIds` prop: every selectable data row ID for the current query, including rows not yet loaded. */
  private allRowIds: string[] | undefined = undefined;
  /** Cached `Set` of `allRowIds` (non-observable; synced in `setAllRowIds`) for O(1) membership checks. */
  private allRowIdSet: Set<string> | undefined = undefined;
  /** The `allRowIds` captured by the last header select-all; unloaded rows in it count as selected. */
  private selectAllIds: string[] | undefined = undefined;
  /** Cached `Set` of `selectAllIds` (non-observable; synced in `setSelectAll`) so `setRows` lookups stay O(1). */
  private selectAllIdSet: Set<string> | undefined = undefined;
  /** IDs in `selectAllIds` that were deselected since the select-all, i.e. unchecked rows or deleted rows. */
  private readonly deselectedIds = observable.set<string>();
  private readonly rowStates = new RowStates(this);
  private readonly columnStates = new ColumnStates<R>();
  // Keeps track of the 'active' row, formatted `${row.kind}_${row.id}`
  activeRowId: string | undefined = undefined;
  // Keeps track of the 'active' cell, formatted `${row.kind}_${row.id}_${column.name}`
  activeCellId: string | undefined = undefined;
  /** Stores the current client-side type-ahead search/filter. */
  search: string[] = [];
  /** Stores whether CSVs should have some prefix rows. */
  csvPrefixRows: string[][] | undefined = undefined;

  // Tracks the current `sortConfig`
  public sortConfig: GridSortConfig | undefined;
  // Tracks the active sort column(s), so GridTable or SortHeaders can reactively
  // re-render (for GridTable, only if client-side sorting)
  public sort: SortState = {};
  // Keep track of the `initialSortState` so we can (1) revert back to it, and (2) properly derive next sort state
  private initialSortState: SortState | undefined;
  // The server-side `onSort` callback, if any.
  private onSort: ((orderBy: any | undefined, direction: Direction | undefined) => void) | undefined;
  onRowSelect: OnRowSelect<any> | undefined = undefined;

  /**
   * Creates the `RowState` for a given `GridTable`.
   */
  constructor(api: GridTableApi<any>) {
    this.api = api;
    // Make ourselves an observable so that mobx will do caching of .collapseIds so
    // that it'll be a stable identity for GridTable to useMemo against.
    makeAutoObservable(this, {
      // We use `ref`s so that observables can watch the immutable data change w/o deeply proxy-ifying Apollo fragments
      rows: observableRef,
      propRows: false,
      optimisticOrder: false,
      columns: observableRef,
      search: observableRef,
      // ID lists can be large, so only track their identity, not each entry
      allRowIds: observableRef,
      allRowIdSet: false,
      selectAllIds: observableRef,
      selectAllIdSet: false,
    } as any);
    // If the kept rows went from empty to not empty, then introduce the SELECTED_GROUP row as collapsed
    reaction(
      () => [...this.keptRows.values()],
      (curr, prev) => {
        if (prev.length === 0 && curr.length > 0) {
          this.rowStates.get(KEPT_GROUP).collapsed = true;
        }
      },
    );
  }

  loadCollapse(persistCollapse: string): void {
    this.persistCollapse = persistCollapse;
    this.rowStates.storage.load(persistCollapse);
    this.columnStates.loadExpanded(persistCollapse);
  }

  initSortState(sortConfig: GridSortConfig | undefined, columns: GridColumnWithId<R>[]) {
    if (this.sortConfig) {
      return;
    }

    this.sortConfig = sortConfig;

    if (sortConfig?.on === "client") {
      const { initial, primary } = sortConfig;
      const primaryKey: string | undefined = primary?.[0];
      const persistentSortData = primaryKey
        ? { persistent: { columnId: primaryKey, direction: primary?.[1] ?? ASC } }
        : {};

      if (initial === undefined && "initial" in sortConfig) {
        // if explicitly set to `undefined`, then do not sort
        this.initialSortState = undefined;
      } else if (initial) {
        this.initialSortState = { current: { columnId: initial[0], direction: initial[1] }, ...persistentSortData };
      } else {
        // If no explicit sortState, assume 1st column ascending
        const firstSortableColumn = columns.find((c) => c.clientSideSort !== false)?.id;
        this.initialSortState = firstSortableColumn
          ? { current: { columnId: firstSortableColumn, direction: ASC }, ...persistentSortData }
          : undefined;
      }
    } else {
      this.initialSortState = sortConfig?.value
        ? { current: { columnId: sortConfig?.value[0], direction: sortConfig?.value[1] } }
        : undefined;
    }

    // Only change `this.sort` if `initialSortState` is defined.
    if (this.initialSortState) {
      this.sort = this.initialSortState;
    }

    this.onSort = sortConfig?.on === "server" ? sortConfig.onSort : undefined;
  }

  setSortKey(clickedColumnId: string) {
    if (this.sortConfig) {
      const newState = deriveSortState(this.sort, clickedColumnId, this.initialSortState);
      this.sort = newState ?? {};
      if (this.onSort) {
        const { columnId, direction } = newState?.current ?? {};
        this.onSort(columnId, direction);
      }
    }
  }

  get sortState(): SortState | undefined {
    return this.sort.current ? this.sort : undefined;
  }

  /** Returns a client-side sort function, if applicable. */
  get sortFn(): ((a: RowState<R>, b: RowState<R>) => number) | undefined {
    const { sortState, sortConfig, visibleColumns } = this;
    if (!sortState || sortConfig?.on !== "client") return undefined;
    // sortRows.ts wants to sort based on the GridDataRow, so make a small `rowStateFn` adapter
    const dataRowFn = sortFn(visibleColumns, sortState, !!sortConfig.caseSensitive);
    return (a: RowState<R>, b: RowState<R>) => dataRowFn(a.row as any, b.row as any);
  }

  // Updates the list of rows and regenerates the collapsedRows property if needed.
  setRows(rows: GridDataRow<R>[]): void {
    this.propRows = rows;
    let next = rows;
    if (this.optimisticOrder) {
      if (rowOrderKey(rows) === this.optimisticOrder.baseKey) {
        next = applyRowOrder(rows, this.optimisticOrder.order);
      } else {
        this.optimisticOrder = undefined;
      }
    }
    this.rowStates.setRows(next);
    this.rows = next;
  }

  /** Applies a committed drag order immediately until `props.rows` catches up or the drop fails. */
  applyOptimisticRowOrder(order: DroppedRow[]): void {
    const baseKey = this.optimisticOrder?.baseKey ?? rowOrderKey(this.propRows);
    this.optimisticOrder = { baseKey, order };
    const next = applyRowOrder(this.propRows, order);
    this.rowStates.setRows(next);
    this.rows = next;
  }

  /**
   * Reverts a pending optimistic drag order when `dragAndDrop.onDrop` throws or rejects.
   * Note: if multiple drags happen before `props.rows` updates and the latest fails, this rolls back to `propRows`.
   */
  revertOptimisticRowOrder(order: DroppedRow[]): void {
    if (this.optimisticOrder?.order !== order) return;
    this.optimisticOrder = undefined;
    this.rowStates.setRows(this.propRows);
    this.rows = this.propRows;
  }

  /** The rows in the data order that a row drag reorders (including any pending optimistic drag). */
  get dataRows(): GridDataRow<R>[] {
    return this.rows;
  }

  setColumns(columns: GridColumnWithId<R>[], visibleColumnsStorageKey: string | undefined): void {
    if (columns !== this.columns) {
      this.columnStates.setColumns(columns, visibleColumnsStorageKey);
      this.columns = columns;
    }
  }

  setSearch(search: string | undefined): void {
    // Break up "foo bar" into `[foo, bar]` and a row must match both `foo` and `bar`
    this.search = (search && search.split(/ +/)) || [];
  }

  setCsvPrefixRows(csvPrefixRows: string[][] | undefined): void {
    this.csvPrefixRows = csvPrefixRows;
  }

  setAllRowIds(allRowIds: string[] | undefined): void {
    if (this.allRowIds === allRowIds) return;
    this.allRowIds = allRowIds;
    this.allRowIdSet = allRowIds && new Set(allRowIds);
  }

  get visibleRows(): RowState<R>[] {
    return this.rowStates.visibleRows;
  }

  /** Visible columns, including any expanded children. */
  get visibleColumns(): GridColumnWithId<R>[] {
    return this.columnStates.allVisibleColumns("web").map((cs) => cs.column);
  }

  /** Visible columns that take a layout slot. Row control columns (select, collapse) are left out. */
  get layoutColumns(): GridColumnWithId<R>[] {
    return toLayoutColumns(this.visibleColumns);
  }

  /** Row control columns (collapse, select), when visible. Drawn in the first content cell. */
  get controlColumns(): GridColumnWithId<R>[] {
    return rowControlColumns(this.visibleColumns);
  }

  /** Extra width the first content column needs for the in-cell chevron and checkbox. */
  get controlWidthPx(): number {
    return firstContentControlPx(this.controlColumns);
  }

  /** True when any top-level data row has children. Every top-level row then uses the small hierarchy type. */
  get topLevelHasChildren(): boolean {
    return this.rows.some((row) => !reservedRowKinds.includes(row.kind) && !!row.children?.length);
  }

  /** Returns visible columns, i.e. those that are visible + any expanded children. */
  get visibleCsvColumns(): GridColumnWithId<R>[] {
    return this.columnStates.allVisibleColumns("csv").map((cs) => cs.column);
  }

  /** Implements GridTableApi.visibleColumnIds. */
  get visibleColumnIds(): string[] {
    return this.visibleColumns.map((cs) => cs.id);
  }

  setVisibleColumns(ids: string[], opts?: { shareColumnVisibility?: boolean }) {
    this.columnStates.setVisibleColumns(ids, opts);
  }

  get expandedColumnIds(): string[] {
    return this.columnStates.expandedColumns.map((cs) => cs.column.id);
  }

  isExpandedColumn(columnId: string): boolean {
    return this.columnStates.get(columnId).isExpanded;
  }

  toggleExpandedColumn(columnId: string) {
    this.columnStates.get(columnId).toggleExpanded();
  }

  numberOfExpandedChildren(columnId: string): number {
    // Should this be only _visible_ children?
    return this.columnStates.get(columnId).children?.length ?? 0;
  }

  loadExpandedColumns(columnId: string): Promise<void> {
    return this.columnStates.get(columnId).doExpand();
  }

  /**
   * Returns selected data rows (non-header, non-totals, etc.), ignoring rows that
   * have `row.selectable !== false`.
   */
  get selectedRows(): RowState<R>[] {
    return this.rowStates.allStates.filter((rs) => rs.isSelected && !reservedRowKinds.includes(rs.row.kind));
  }

  /** How many leaf rows are selected, for `GridTableLayout`'s selection summary; see `GridDataRow.childrenCount`. */
  get selectedLeafRowCount(): number {
    const loaded = this.rowStates.allStates.reduce((sum, rs) => sum + rs.selectedLeafRowCount, 0);
    return loaded + this.unloadedSelectedIds.length;
  }

  /** Select-all IDs that have no active `RowState` and weren't deselected, i.e. selected rows that aren't rendered. */
  get unloadedSelectedIds(): string[] {
    if (!this.selectAllIds) return [];
    return this.selectAllIds.filter((id) => !this.rowStates.hasActive(id) && !this.deselectedIds.has(id));
  }

  /** The unloaded selected IDs that no longer match `allRowIds`, i.e. hidden by a filter; counted in the kept group. */
  get hiddenUnloadedSelectedCount(): number {
    if (!this.selectAllIds || this.allRowIds === this.selectAllIds) return 0;
    const unloaded = this.unloadedSelectedIds;
    if (unloaded.length === 0) return 0;
    return unloaded.filter((id) => !this.allRowIdSet?.has(id)).length;
  }

  /**
   * Whether `id` is in the current `allRowIds` query.
   *
   * Lets `RowState.isKept` distinguish a row that was filtered out from one that only dropped out of `props.rows` because pagination reset to page 1.
   */
  isInAllRowIds(id: string): boolean {
    // Touch `allRowIds` so MobX observers track changes even though `allRowIdSet` is non-observable
    return !!this.allRowIds && !!this.allRowIdSet?.has(id);
  }

  /** The kind of the loaded data rows, which unloaded selected IDs are assumed to have; undefined until one loads. */
  get dataRowKind(): string | undefined {
    return (
      this.rows.find((row) => !reservedRowKinds.includes(row.kind))?.kind ??
      this.rowStates.allStates.find((rs) => !rs.isReservedKind)?.kind
    );
  }

  /** Combines the loaded children's header state with any unloaded or paged-out rows in `allRowIds` / `selectAllIds`. */
  headerSelectedState(loadedState: SelectedState, hasLoadedSelectableChildren: boolean): SelectedState {
    // Selected rows that dropped out of `props.rows` while still in `allRowIds` aren't in `keptRows` or `visibleChildren`, so check them here too
    const hasPagedOutSelected = this.rowStates.allStates.some(
      (rs) => rs.removed === "soft" && rs.selected && !rs.isKept && !rs.isReservedKind,
    );
    const hasUnloadedSelected = this.unloadedSelectedIds.length > 0 || hasPagedOutSelected;
    const allCurrentIncluded =
      !!this.allRowIds && this.allRowIds === this.selectAllIds && this.deselectedIds.size === 0;
    const hasUnloadedUnselected =
      !allCurrentIncluded &&
      (this.allRowIds?.some((id) => !this.rowStates.hasActive(id) && !this.isSelectAllIncluded(id)) ?? false);
    if (!hasUnloadedSelected && !hasUnloadedUnselected) return loadedState;
    if (!hasLoadedSelectableChildren) {
      if (!hasUnloadedSelected) return "unchecked";
      return hasUnloadedUnselected ? "partial" : "checked";
    }
    if (loadedState === "checked" && !hasUnloadedUnselected) return "checked";
    if (loadedState === "unchecked" && !hasUnloadedSelected) return "unchecked";
    return "partial";
  }

  /** Whether a row that just loaded should start selected, because a select-all includes it. */
  isSelectAllIncluded(id: string): boolean {
    // Touch `selectAllIds` so MobX observers track changes even though `selectAllIdSet` is non-observable
    return !!this.selectAllIds && !!this.selectAllIdSet?.has(id) && !this.deselectedIds.has(id);
  }

  /** Records a select/deselect of a row inside the select-all, so it stays out of (or back in) the count. */
  recordSelectAllChange(id: string, selected: boolean): void {
    if (!this.selectAllIdSet?.has(id)) return;
    if (selected) this.deselectedIds.delete(id);
    else this.deselectedIds.add(id);
  }

  /** Captures `allRowIds` on a header select-all (keeping any hidden unloaded selections), and clears otherwise. */
  private setSelectAll(selected: boolean): void {
    if (!selected) {
      this.selectAllIds = undefined;
      this.selectAllIdSet = undefined;
      this.deselectedIds.clear();
      return;
    }
    const prevUnloaded = this.selectAllIds === this.allRowIds ? [] : this.unloadedSelectedIds;
    if (prevUnloaded.length === 0) {
      this.selectAllIds = this.allRowIds;
    } else {
      const current = this.allRowIds ?? [];
      const currentSet = new Set(current);
      this.selectAllIds = [...current, ...prevUnloaded.filter((id) => !currentSet.has(id))];
    }
    this.selectAllIdSet = this.selectAllIds && new Set(this.selectAllIds);
    this.deselectedIds.clear();
  }

  /** Returns kept group row, with the latest kept children, if any. */
  get keptRowGroup(): GridDataRow<R> {
    return this.rowStates.get(KEPT_GROUP).row;
  }

  /** Returns kept rows, i.e. those that were user-selected but then client-side or server-side filtered. */
  get keptRows(): GridDataRow<R>[] {
    return this.rowStates.keptRows.map((rs) => rs.row);
  }

  // Should be called in an Observer/useComputed to trigger re-renders
  getSelected(id: string): SelectedState {
    const rs = this.rowStates.get(id);
    // The header has special behavior to "see through" selectable parents
    return id === HEADER ? rs.selectedStateForHeader : rs.selectedState;
  }

  selectRow(id: string, selected: boolean): void {
    if (id === HEADER) {
      this.setSelectAll(selected);
      if (!selected) {
        // Paged-out selected rows (soft-removed, still in `allRowIds`) aren't in `keptRows` or `visibleChildren`, so header unselect must clear them directly
        for (const rs of this.rowStates.allStates) {
          if (rs.removed === "soft" && rs.selected && !rs.isKept) {
            rs.select(false);
          }
        }
      }
    }
    this.rowStates.get(id).select(selected);
  }

  get collapsedIds(): string[] {
    return this.rowStates.collapsedRows.map((rs) => rs.row.id);
  }

  // Should be called in an Observer/useComputed to trigger re-renders
  isCollapsed(id: string): boolean {
    return this.rowStates.get(id).collapsed;
  }

  toggleCollapsed(id: string): void {
    this.rowStates.toggleCollapsed(id);
  }

  /** Returns rows directly pinned to the top. */
  get pinnedRows(): RowState<R>[] {
    return this.rowStates.pinnedRows;
  }

  /** Returns the rows for the pinned section, i.e. pinned rows plus the children that hoist with them. */
  get pinnedSectionRows(): RowState<R>[] {
    return this.rowStates.pinnedSectionRows;
  }

  // Should be called in an Observer/useComputed to trigger re-renders
  isPinnedRow(id: string): PinnedState | undefined {
    return this.rowStates.get(id).pinnedState;
  }

  pinRow(id: string): void {
    this.rowStates.get(id).setPinned(true);
  }

  unpinRow(id: string): void {
    this.rowStates.get(id).setPinned(false);
  }

  togglePinned(id: string): void {
    this.rowStates.get(id).togglePinned();
  }

  deleteRows(ids: string[]): void {
    this.rows = this.rows.filter((row) => !ids.includes(row.id));
    this.propRows = this.propRows.filter((row) => !ids.includes(row.id));
    this.optimisticOrder = undefined;
    // A deleted row shouldn't come back as selected if it reloads while the select-all is active
    for (const id of ids) this.recordSelectAllChange(id, false);
    this.rowStates.delete(ids);
  }
}

/** Provides a context for rows to access their table's `TableState`. */
export const TableStateContext = React.createContext<{
  tableState: TableState<any>;
  tableContainerRef?: React.MutableRefObject<HTMLElement | null>;
  rowDrag?: RowDragState<any>;
}>({
  get tableState(): TableState<any> {
    throw new Error("No TableStateContext provider");
  },
  tableContainerRef: undefined,
  rowDrag: undefined,
});

// Exported for testing purposes
export function deriveSortState(
  currentSortState: SortState,
  clickedKey: string,
  initialSortState: SortState | undefined,
): SortState | undefined {
  // If the current sort state is not defined then sort ASC on the clicked key.
  if (!currentSortState.current) {
    return { ...initialSortState, current: { columnId: clickedKey, direction: ASC } };
  }

  const {
    current: { columnId: currentKey, direction: currentDirection },
  } = currentSortState;

  // If clicking a new column, then sort ASC on the clicked key
  if (clickedKey !== currentKey) {
    return { ...initialSortState, current: { columnId: clickedKey, direction: ASC } };
  }

  // If there is an `initialSortState` and we're clicking on that same key, then flip the sort.
  // Handles cases where the initial sort is DESC so that we can allow for DESC to ASC sorting.
  if (initialSortState && initialSortState.current?.columnId === clickedKey) {
    return {
      ...initialSortState,
      current: { columnId: clickedKey, direction: (currentDirection as any as string) === ASC ? DESC : ASC },
    };
  }

  // Otherwise when clicking the current column, toggle through sort states
  if ((currentDirection as any as string) === ASC) {
    // if ASC -> go to desc
    return { ...initialSortState, current: { columnId: clickedKey, direction: DESC } };
  }

  // Else, direction is already DESC, so revert to original sort value.
  return initialSortState;
}

type ColumnSort = {
  columnId: string;
  direction: Direction;
};

export type SortState = {
  current?: ColumnSort;
  /** The persistent sort is always applied first, i.e. for schedules, probably. */
  persistent?: ColumnSort;
};

export type SortOn = "client" | "server" | undefined;
