import { compareShallow } from "mobx";
import { computedFn } from "mobx-utils";
import { type MutableRefObject, useMemo } from "react";
import type { ListRange, VirtuosoHandle } from "react-virtuoso";
import type { GridDataRow } from "src/components/Table/components/Row";
import type {
  DiscriminateUnion,
  GridTableScrollOptions,
  GridTableScrollToRowOptions,
  Kinded,
  MaybeFn,
  PinnedState,
} from "src/components/Table/types";
import type { GridRowLookup } from "src/components/Table/utils/GridRowLookup";
import { createRowLookup, getKinds, shouldSkipScrollTo } from "src/components/Table/utils/GridRowLookup";
import { TableState } from "src/components/Table/utils/TableState";
import { applyRowFn, isGridCellContent, isJSX } from "src/components/Table/utils/utils";
import { isDefined } from "src/utils/helpers";

/**
 * Creates an `api` handle to drive a `GridTable`.
 *
 * ```
 * const api = useGridTableApi<Row>();
 * const count = useComputed(() => api.getSelectedRows().length, [api]);
 * ...
 * return <GridTable api={api} />
 * ```
 *
 * This is very similar to a `useRef`, except that the parent function has
 * immediate access to `api` and can use it for `useComputed`, instead of
 * having to wait for `ref.current` to be set after the child `GridTable`
 * has run.
 */
export function useGridTableApi<R extends Kinded>(): GridTableApi<R> {
  return useMemo(() => new GridTableApiImpl<R>(), []);
}

/** Provides an imperative API for an application page to interact with the table. */
export type GridTableApi<R extends Kinded> = {
  /** Scrolls row `index` into view;  only supported with `as=virtual` and after a `useEffect`.
   *
   * Defaults "smooth" behavior; Use {index, behavior: "auto"} for instant scroll in cases where grid table has many, many records and the scroll effect is undesirable.
   * Prefer `scrollToRow`, which resolves the index for you.
   * */
  scrollToIndex(index: GridTableScrollOptions): void;
  /**
   * Scrolls the row into view (smooth by default), unless it's already among the rendered rows.
   *
   * Does nothing for pinned or hidden rows, or when the table isn't `as=virtual`.
   */
  scrollToRow(kind: R["kind"], id: string, opts?: GridTableScrollToRowOptions): void;

  /** Returns the currently-visible rows. */
  getVisibleRows(): GridDataRow<R>[];
  /** Returns the currently-visible rows of the given `kind`. */
  getVisibleRows<K extends R["kind"]>(kind: K): GridDataRow<DiscriminateUnion<R, "kind", K>>[];
  /** Returns the visible rows just before/after `row`, overall and per kind, i.e. for SuperDrawer prev/next. */
  getAdjacentRows(row: GridDataRow<R>, additionalFilter?: (row: GridDataRow<R>) => boolean): AdjacentRows<R>;

  /**
   * Returns the ids of currently-selected rows, including selected rows not yet loaded (see `GridTable`'s `allRowIds`).
   *
   * Unloaded ids are only included when `kind` is omitted or is the kind of the loaded data rows.
   */
  getSelectedRowIds(): string[];
  getSelectedRowIds<K extends R["kind"]>(kind: K): string[];
  /** Returns the currently-selected rows that are loaded; selected rows not yet loaded are only in `getSelectedRowIds`. */
  getSelectedRows(): GridDataRow<R>[];
  /** Returns the currently-selected rows of the given `kind`. */
  getSelectedRows<K extends R["kind"]>(kind: K): GridDataRow<DiscriminateUnion<R, "kind", K>>[];
  /** Returns how many leaf rows are selected; see `GridDataRow.childrenCount`. */
  getSelectedLeafRowCount(): number;
  /** Set selected state of a row by id. */
  selectRow(id: string, selected?: boolean): void;
  /** De-selects all selected rows. */
  clearSelections(): void;

  /** Whether a row is currently collapsed. */
  isCollapsedRow(id: string): boolean;
  /** Toggle collapse state of a row by id. */
  toggleCollapsedRow(id: string): void;

  /**
   * How a row is pinned to the top: "self" when it's pinned itself, "parent" when it shows with a pinned parent
   * (and can't be unpinned on its own), or `undefined` when it isn't pinned. Check `=== "self"` before `unpinRow`.
   */
  isPinnedRow(id: string): PinnedState | undefined;
  /** Pins a row to the top so it stays visible (sticky) while the body scrolls. */
  pinRow(id: string): void;
  /** Removes a row's runtime pin. */
  unpinRow(id: string): void;
  /** Toggles a row's runtime pinned state. */
  togglePinnedRow(id: string): void;
  /** Returns the ids of currently pinned rows, not including children shown with a pinned parent. */
  getPinnedRowIds(): string[];

  /** Sets the internal state of 'activeRowId' */
  setActiveRowId(id: string | undefined): void;
  /** Sets the internal state of 'activeCellId' */
  setActiveCellId(id: string | undefined): void;

  /** Deletes a row from the table, i.e. so it's not detected as kept. */
  deleteRows(ids: string[]): void;

  getVisibleColumnIds(): string[];
  /** Shows the columns in `ids` and hides the others. With `shareColumnVisibility`, a column not in the table takes the visibility of the current column with the same leaf name. */
  setVisibleColumns(ids: string[], opts?: { shareColumnVisibility?: boolean }): void;
  resetColumnWidths(): void;

  /**
   * Triggers the table's current content to be downloaded as a CSV file.
   *
   * This currently assumes client-side pagination/sorting, i.e. we have the full dataset in memory.
   */
  downloadToCsv(fileName: string): void;

  /**
   * Copies the table's current content to the clipboard.
   *
   * This currently assumes client-side pagination/sorting, i.e. we have the full dataset in memory.
   */
  copyToClipboard(): Promise<void>;
};

type NextPrev<R extends Kinded> = {
  next: GridDataRow<R> | undefined;
  prev: GridDataRow<R> | undefined;
};

type AdjacentRows<R extends Kinded> = NextPrev<R> & {
  [P in R["kind"]]: NextPrev<DiscriminateUnion<R, "kind", P>>;
};

/** Adds per-row methods to the `api`, i.e. for getting currently-visible children. */
export type GridRowApi<R extends Kinded> = GridTableApi<R> & {
  getVisibleChildren(): GridDataRow<R>[];
  getVisibleChildren<K extends R["kind"]>(kind: K): GridDataRow<DiscriminateUnion<R, "kind", K>>[];
  getSelectedChildren(): GridDataRow<R>[];
  getSelectedChildren<K extends R["kind"]>(kind: K): GridDataRow<DiscriminateUnion<R, "kind", K>>[];
};

// Using `FooImpl`to keep the public GridTableApi definition separate.
export class GridTableApiImpl<R extends Kinded> implements GridTableApi<R> {
  // This is public to GridTable but not exported outside of Beam
  readonly tableState: TableState<R> = new TableState(this);
  virtuosoRef: MutableRefObject<VirtuosoHandle | null> = { current: null };
  virtuosoRangeRef: MutableRefObject<ListRange | null> = { current: null };
  lookup!: GridRowLookup<R>;
  resetColumnWidthsFn?: () => void;
  // Set by GridTable, which knows the order of the virtual list's items
  virtualIndexOf?: (kind: string, id: string) => number;

  constructor() {
    // This instance gets spread into each row's GridRowApi, so bind the methods up-front
    bindMethods(this);
    // Memoize these so that if the user is creating new `data` instances on every render, they
    // can use `getSelectedRowIds` to observer a stable list of `[pi:1, pi:2]`, etc.
    this.getVisibleRowsImpl = computedFn(this.getVisibleRowsImpl, { equals: compareShallow });
    this.getVisibleRowIdsImpl = computedFn(this.getVisibleRowIdsImpl, { equals: compareShallow });
    this.getSelectedRowsImpl = computedFn(this.getSelectedRowsImpl, { equals: compareShallow });
    this.getSelectedRowIdsImpl = computedFn(this.getSelectedRowIdsImpl, { equals: compareShallow });
    this.getPinnedRowIdsImpl = computedFn(this.getPinnedRowIdsImpl, { equals: compareShallow });
  }

  /** Called once by the GridTable when it takes ownership of this api instance. */
  init(
    persistCollapse: string | undefined,
    virtuosoRef: MutableRefObject<VirtuosoHandle | null>,
    virtuosoRangeRef: MutableRefObject<ListRange | null>,
  ) {
    // Technically this drives both row-collapse and column-expanded
    if (persistCollapse) this.tableState.loadCollapse(persistCollapse);
    this.virtuosoRef = virtuosoRef;
    this.virtuosoRangeRef = virtuosoRangeRef;
    this.lookup = createRowLookup(this);
  }

  public scrollToIndex(indexOrOptions: GridTableScrollOptions): void {
    if (!this.virtuosoRef.current) return;

    const scrollToOpts =
      typeof indexOrOptions === "number" ? { index: indexOrOptions, behavior: "smooth" as const } : indexOrOptions;

    if (shouldSkipScrollTo(scrollToOpts.index, this.virtuosoRangeRef)) return;

    this.virtuosoRef.current.scrollToIndex(scrollToOpts);
  }

  public scrollToRow(kind: R["kind"], id: string, opts?: GridTableScrollToRowOptions): void {
    const index = this.virtualIndexOf?.(kind, id) ?? -1;
    if (index === -1) return;
    this.scrollToIndex({ index, behavior: "smooth", ...opts });
  }

  public getAdjacentRows(
    row: GridDataRow<R>,
    additionalFilter: (row: GridDataRow<R>) => boolean = () => true,
  ): AdjacentRows<R> {
    const rows = this.tableState.visibleRows.map((rs) => rs.row).filter(additionalFilter);
    // Ensure we have `result.kind = {}` for each kind
    const result: any = Object.fromEntries(getKinds(this.tableState.visibleColumns).map((kind) => [kind, {}]));
    // This is an admittedly cute/fancy scan, instead of just `rows.findIndex`, but
    // we do it this way so that we can do kind-aware prev/next detection.
    let key: "prev" | "next" = "prev";
    for (let i = 0; i < rows.length; i++) {
      const each = rows[i];
      // Flip from prev to next when we find it
      if (each.kind === row.kind && each.id === row.id) {
        key = "next";
      } else {
        if (key === "prev") {
          // prev always overwrites what was there before
          result[key] = each;
          result[each.kind][key] = each;
        } else {
          // next only writes first seen
          result[key] ??= each;
          result[each.kind][key] ??= each;
        }
      }
    }
    return result;
  }

  public getSelectedRowIds(kind?: string): string[] {
    return this.getSelectedRowIdsImpl(kind ?? undefined);
  }

  // impl with required param for computedFn
  private getSelectedRowIdsImpl(kind: string | undefined): string[] {
    const loadedIds = this.tableState.selectedRows.filter((rs) => !kind || rs.kind === kind).map((rs) => rs.row.id);
    // Unloaded rows have no kind of their own, so they belong to the table's data kind
    const includeUnloaded = !kind || kind === this.tableState.dataRowKind;
    return includeUnloaded ? [...loadedIds, ...this.tableState.unloadedSelectedIds] : loadedIds;
  }

  public getSelectedRows(kind?: string): any {
    return this.getSelectedRowsImpl(kind ?? undefined);
  }

  // impl with required param for computedFn
  private getSelectedRowsImpl(kind: string | undefined): any {
    return this.tableState.selectedRows.filter((rs) => !kind || rs.kind === kind).map((rs) => rs.row);
  }

  public getSelectedLeafRowCount(): number {
    return this.tableState.selectedLeafRowCount;
  }

  // The `any` is not great, but getting the overload to handle the optional kind is annoying
  public getVisibleRows(kind?: string): any {
    return this.getVisibleRowsImpl(kind ?? undefined);
  }

  // impl with required param for computedFn
  private getVisibleRowsImpl(kind: string | undefined) {
    return this.tableState.visibleRows.filter((row) => !kind || row.kind === kind).map((rs) => rs.row);
  }

  public getVisibleRowIds(kind?: string): any {
    return this.getVisibleRowIdsImpl(kind ?? undefined);
  }

  // impl with required param for computedFn
  private getVisibleRowIdsImpl(kind: string | undefined) {
    return this.tableState.visibleRows.filter((row) => !kind || row.kind === kind).map((rs) => rs.row.id);
  }

  public clearSelections(id?: string) {
    this.tableState.selectRow("header", false);
  }

  public setActiveRowId(id: string | undefined) {
    this.tableState.activeRowId = id;
  }

  public setActiveCellId(id: string | undefined) {
    this.tableState.activeCellId = id;
  }

  public selectRow(id: string, selected: boolean = true) {
    this.tableState.selectRow(id, selected);
  }

  public toggleCollapsedRow(id: string) {
    this.tableState.toggleCollapsed(id);
  }

  public isCollapsedRow(id: string) {
    return this.tableState.isCollapsed(id);
  }

  public isPinnedRow(id: string): PinnedState | undefined {
    return this.tableState.isPinnedRow(id);
  }

  public pinRow(id: string) {
    this.tableState.pinRow(id);
  }

  public unpinRow(id: string) {
    this.tableState.unpinRow(id);
  }

  public togglePinnedRow(id: string) {
    this.tableState.togglePinned(id);
  }

  public getPinnedRowIds(): string[] {
    return this.getPinnedRowIdsImpl();
  }

  private getPinnedRowIdsImpl(): string[] {
    return this.tableState.pinnedRows.map((rs) => rs.row.id);
  }

  public setVisibleColumns(ids: string[], opts?: { shareColumnVisibility?: boolean }) {
    this.tableState.setVisibleColumns(ids, opts);
  }

  public getVisibleColumnIds() {
    return this.tableState.visibleColumnIds;
  }

  public resetColumnWidths(): void {
    this.resetColumnWidthsFn?.();
  }

  public deleteRows(ids: string[]) {
    this.tableState.deleteRows(ids);
  }

  public downloadToCsv(fileName: string): void {
    // Create a link element, set the download attribute with the provided filename
    const link = document.createElement("a");
    if (link.download === undefined) throw new Error("This browser does not support the download attribute.");
    // Create a Blob from the CSV content
    const url = URL.createObjectURL(
      new Blob([this.generateCsvContent().join("\n")], { type: "text/csv;charset=utf-8;" }),
    );
    link.setAttribute("href", url);
    // Strip .csv so we can replace `.`s and then add it back...
    // (We replace dots to prevent them from messing up the file name extension.)
    const downloadName = fileName.replace(/\.csv$/, "").replace(/\./g, "_") + ".csv";
    link.setAttribute("download", downloadName);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  public copyToClipboard(): Promise<void> {
    // Copy the CSV content to the clipboard
    const content = this.generateCsvContent().join("\n");
    return navigator.clipboard.writeText(content).catch((err) => {
      // Let the user know the copy failed...
      window.alert("Failed to copy to clipboard, probably due to browser restrictions.");
      throw err;
    });
  }

  // visibleForTesting, not part of the GridTableApi
  // ...although maybe it could be public someday, to allow getting the raw the CSV content
  // and then sending it somewhere else, like directly to a gsheet.
  public generateCsvContent(): string[] {
    const csvPrefixRows = this.tableState.csvPrefixRows?.map((row) => row.map(escapeCsvValue).join(",")) ?? [];
    // Convert the array of rows into CSV format
    const dataRows = this.tableState.visibleRows.map((rs) => {
      const values = this.tableState.visibleCsvColumns.map((c) => {
        // Just guessing for level=1
        const maybeContent = applyRowFn(c, rs.row, this as any as GridRowApi<R>, 1, true, undefined);
        if (isGridCellContent(maybeContent)) {
          const cell = maybeContent;
          const content = maybeApply(cell.content);
          // Anything not isJSX (like a string) we can put into the CSV directly
          if (!isJSX(content)) return content;
          // Otherwise use the value/sortValue values
          return isDefined(cell.value) ? maybeApply(cell.value) : cell.sortValue ? maybeApply(cell.sortValue) : "-"; // Do we need the "-" handling unclear if we use it ever
        } else {
          // ReactNode
          return isJSX(maybeContent) ? "-" : maybeContent;
        }
      });
      return values.map(toCsvString).map(escapeCsvValue).join(",");
    });
    return [...csvPrefixRows, ...dataRows];
  }
}

function toCsvString(value: any): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return value.toString();
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function escapeCsvValue(value: string): string {
  // Wrap values with special chars in quotes, and double quotes themselves
  if (value.includes('"') || value.includes(",") || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function bindMethods(instance: any): void {
  Object.getOwnPropertyNames(Object.getPrototypeOf(instance)).forEach((key) => {
    if (instance[key] instanceof Function && key !== "constructor") instance[key] = instance[key].bind(instance);
  });
}

export function maybeApply<T>(maybeFn: MaybeFn<T>): T {
  return typeof maybeFn === "function" ? (maybeFn as any)() : maybeFn;
}
