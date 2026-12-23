import { makeAutoObservable, observableRef, reaction } from "mobx";
import { resolveCompanion, type GridRowCompanion } from "src/components/Table/components/CompanionRow";
import type { GridDataRow } from "src/components/Table/components/Row";
import { maybeApply, type GridRowApi } from "src/components/Table/GridTableApi";
import type { GridChangeState, Kinded, MaybeFn, PinnedState } from "src/components/Table/types";
import type { RowStates } from "src/components/Table/utils/RowStates";
import type { SelectedState } from "src/components/Table/utils/TableState";
import { applyRowFn, HEADER, KEPT_GROUP, matchesFilter, reservedRowKinds } from "src/components/Table/utils/utils";

/**
 * A reactive/observable state of each GridDataRow's current behavior.
 *
 * We set up the RowStates in a tree, just like GridDataRow, to make business logic
 * that uses parent/children easier to write, i.e. selected-ness and collapsed-ness.
 */
export class RowState<R extends Kinded> {
  /** Our row, not actually observed, b/c each `createRows` calc creates unstable rows. */
  private _row!: GridDataRow<R>;
  /** Our data, only ref observed, so we don't crawl into GraphQL fragments. */
  private _data: unknown;
  /** Our children row states, as of the latest `props.rows`, without any filtering applied. */
  children: RowState<R>[] | undefined = undefined;
  /** Whether we are *directly* selected. */
  selected = false;
  /** Whether we are collapsed. */
  collapsed = false;
  /**
   * Whether this row is pinned to the top at runtime — distinct from the declarative `row.fixedSort`,
   * which only reorders within a group. Boolean for now; maybe someday we implement bottom pinning,
   * at which point this would become `"top" | "bottom"`.
   */
  pinned = false;
  private _aiMode: MaybeFn<boolean> | undefined;
  private _change: MaybeFn<GridChangeState | undefined> | undefined;
  private _companion: MaybeFn<GridRowCompanion | null | undefined> | undefined;
  /** The row's `onClick` when it's a string, i.e. a link. */
  private _link: string | undefined = undefined;
  /** Whether the row's `onClick` is a function; `callOnClick` reads the latest `row.onClick` itself. */
  private _hasOnClickFn = false;
  /**
   * Whether our `row` had been in `props.rows`, but then removed, i.e. potentially
   * by server-side filters.
   *
   * We have had a large foot-gun where users "select a row", change the filters,
   * the row disappears (filtered out), and the user clicks "Go!", but the table
   * thinks their previously-selected row is gone (b/c it's not in view), and
   * then the row is inappropriately deleted/unassociated/etc. (b/c in the user's
   * head, it is "still selected").
   *
   * To avoid this, we by default keep selected rows, as "kept rows", to make
   * extra sure the user wants them to go away.
   *
   * - `soft`: left `props.rows` while selected, i.e. hidden by a server-side filter
   *   or on a page that isn't loaded, so we preserve its selection.
   * - `hard`: has no selection to preserve, because it left `props.rows` while
   *   unselected, was unselected after leaving, or was deleted by `api.deleteRows`.
   */
  removed: false | "soft" | "hard" = false;
  private isCalculatingDirectMatch = false;

  constructor(
    private states: RowStates<R>,
    public parent: RowState<R> | undefined,
    row: GridDataRow<R>,
  ) {
    this.row = row;
    this.selected = (!!row.initSelected || states.table.isSelectAllIncluded(row.id)) && row.selectable !== false;
    this.collapsed = states.storage.wasCollapsed(row.id) ?? !!row.initCollapsed;
    this.pinned = !!row.initPinned;
    makeAutoObservable(
      this,
      // 'as any' because the fields are private so don't show up in the type
      {
        _row: false,
        _data: observableRef,
        _aiMode: observableRef,
        _change: observableRef,
        _companion: observableRef,
        isCalculatingDirectMatch: false,
      } as any,
      { name: `RowState@${row.id}` },
    );
    // Ideally we could hook up this reaction conditionally, but for the header RowState,
    // we're initialized by GridTableApiImpl, before TableState.onRowSelect has a chance
    // to be set to GridTableProps.onRowSelect, so for now just always hook up this reaction.
    reaction(
      () => this.selectedState,
      (state) => {
        const isSelected = state === "checked";
        const tableFn = states.table.onRowSelect?.[this.row.kind];
        tableFn && tableFn(this.row.data as any, isSelected, { row, api: states.table.api });
      },
    );
  }

  /** Returns a stable-ish row identity that will only change if our `data` changes. */
  get row(): GridDataRow<R> {
    // This is a noop, but makes mobx see `_data` as a dependency
    return Object.assign(this._row, { data: this._data });
  }

  /** Accepts a new unstable row, i.e. each `createRows` creates a new row literal. */
  set row(row: GridDataRow<R>) {
    // Header, totals, and other reserved rows render as table chrome, not as clickable rows.
    if (reservedRowKinds.includes(row.kind) && row.onClick !== undefined) {
      throw new Error(`Row ${row.kind} ${row.id} is a reserved row kind, so it can't have an onClick`);
    }
    // If `_data` is a stable GraphQL fragment, but row is just a new literal around
    // it, this won't actually cause any reactivity changes. But once _data does change,
    // then anyone watching `.row` will see the new row instance + new data.
    // Rows that are unselectable should not be selected.
    if (row.selectable === false) this.selected = false;
    this._row = row;
    this._data = row.data;
    // Same boolean/fn identity across new row literals must not notify every row.
    if (this._aiMode !== row.aiMode) this._aiMode = row.aiMode;
    if (this._change !== row.change) this._change = row.change;
    if (this._companion !== row.companion) this._companion = row.companion;
    // Links are strings, so a rebuilt `rows` only notifies the rows whose URL changed.
    const link = typeof row.onClick === "string" ? row.onClick : undefined;
    if (this._link !== link) this._link = link;
    // Each `createRows` makes a new `onClick` closure, so only track whether there is one.
    const hasOnClickFn = typeof row.onClick === "function";
    if (this._hasOnClickFn !== hasOnClickFn) this._hasOnClickFn = hasOnClickFn;
  }

  /** The row's `onClick` when it's a string, i.e. the URL the row links to. */
  get link(): string | undefined {
    return this._link;
  }

  /** True when the row's `onClick` is a function. */
  get hasOnClickFn(): boolean {
    return this._hasOnClickFn;
  }

  /** True when the row has an `onClick`, which turns on the pointer cursor and the hover fill. */
  get hasRowAction(): boolean {
    return !!this.link || this.hasOnClickFn;
  }

  /**
   * Calls the latest `row.onClick`, when it's a function.
   *
   * Reads `_row` rather than `row`, because the `row` getter is cached until `data` changes, so it can hold an old closure.
   */
  callOnClick(): void {
    const onClick = this._row.onClick;
    if (typeof onClick === "function") onClick();
  }

  /** True when `row.aiMode` is true or its function returns true. */
  get aiMode(): boolean {
    return !!maybeApply(this._aiMode);
  }

  /** The row's `change`, or its function's result. */
  get change(): GridChangeState | undefined {
    return maybeApply(this._change);
  }

  /** Resolved companion for this row; `undefined` when hidden or unset. */
  get companion() {
    return resolveCompanion(this._companion);
  }

  /**
   * Whether we match a client-side filter; true if no filter is in place.
   *
   * We should try and keep this based solely on "does/does not match the filter",
   * and do any overrides for things like pinning/kept rows/etc. elsewhere.
   */
  get isMatched(): boolean {
    return (
      this.isDirectlyMatched ||
      // A matched parent means show all it's children
      this.hasDirectlyMatchedParent ||
      // An unmatched parent but with matched children means show the parent
      this.hasDirectlyMatchedChildren
    );
  }

  /**
   * Whether we are effectively selected, for `GridTableApi.getSelectedRows`.
   *
   * Note that we don't use "I'm selected || my parent is selected" logic here, because whether a child is selected
   * is actually based on whether it was _visible at the time the parent was selected_. So, we can't just assume
   * "a parent being selected means the child is also selected", and instead parents have to push selected-ness down
   * to their visible children explicitly.
   */
  get isSelected(): boolean {
    // We consider group rows selected if all of their children are selected.
    if (this.isParent) return this.selectedState === "checked";
    return this.selected;
  }

  /** This row's share of `TableState.selectedLeafRowCount`, see `GridDataRow.childrenCount`. */
  get selectedLeafRowCount(): number {
    if (this.isReservedKind) return 0;
    const { childrenCount } = this.row;
    // A checked row with a `childrenCount` stands for that many rows, whether or not they've loaded
    if (childrenCount !== undefined && this.isSelected) return this.isCountedByParent ? 0 : childrenCount;
    if (!this.selected) return 0;
    // A partly checked parent's loaded children count themselves; a lazy group's placeholder child isn't selectable
    if (this.children?.some((c) => c.row.selectable !== false)) return 0;
    return this.isCountedByParent ? 0 : 1;
  }

  /** Whether a checked ancestor's `childrenCount` already includes this row. */
  private get isCountedByParent(): boolean {
    const { parent } = this;
    // A row the page dropped keeps its old `parent`, but no longer belongs to it
    if (!parent || this.removed) return false;
    return (parent.row.childrenCount !== undefined && parent.isSelected) || parent.isCountedByParent;
  }

  /** The UI state for checked/unchecked + "partially checked" for parents. */
  get selectedState(): SelectedState {
    // Parent `selectedState` is special b/c it does not directly depend on the parent's own selected-ness,
    // but instead depends on the current visible children. I.e. a parent might be "selected", but then the
    // client-side filter changes, a child reappears, and we need to transition to partial-ness.
    // If there are no selectable children, we should return "checked" if the parent is selected.
    if (this.isParent && this.hasSelectableChildren) {
      // Use visibleChildren b/c if filters are hiding some of our children, we still want to show fully selected
      const children = this.visibleChildren.filter((c) => c.isSelectionEnabled);
      const allChecked = children.every((child) => child.selectedState === "checked");
      const allUnchecked = children.every((child) => child.selectedState === "unchecked");
      return children.length === 0 ? "unchecked" : allChecked ? "checked" : allUnchecked ? "unchecked" : "partial";
    }
    return this.selected ? "checked" : "unchecked";
  }

  /**
   * A special SelectedState that "sees through"/ignores inferSelectedState, so the header works.
   *
   * I.e. a row might have `inferSelectedState: false`, so is showing unchecked, but the header
   * wants to show partial-ness whenever any given child is selected.
   */
  get selectedStateForHeader(): SelectedState {
    // Hidden unloaded selections are all selected, so an unloaded-only kept group counts as checked for the header
    if (
      this.row.kind === KEPT_GROUP &&
      this.states.keptRows.length === 0 &&
      this.states.table.hiddenUnloadedSelectedCount > 0
    ) {
      return "checked";
    }
    // If there are no selectable children, we should return "checked" if the parent is selected.
    const hasChildren = !!this.children && this.hasSelectableChildren;
    let state: SelectedState;
    if (hasChildren) {
      const children = this.visibleChildren.filter((c) => c.isSelectionEnabled || c.isParent);
      const allChecked = children.every((child) => child.selectedStateForHeader === "checked");
      const allUnchecked = children.every((child) => child.selectedStateForHeader === "unchecked");
      // For the header purposes, if this is a selectable-row (i.e. not inferSelectedState) make sure
      // both the row itself & all children are "all checked" or "not all checked", otherwise consider
      // ourselves partially selected.
      if ((allUnchecked || children.length === 0) && (this.inferSelectedState || !this.selected)) {
        state = "unchecked";
      } else if (allChecked && (this.inferSelectedState || this.selected)) {
        state = "checked";
      } else {
        state = "partial";
      }
    } else {
      state = this.selected ? "checked" : "unchecked";
    }
    return this.row.kind === HEADER ? this.states.table.headerSelectedState(state, hasChildren) : state;
  }

  /**
   * Called to explicitly select/unselect this row.
   *
   * This could be either because the user clicked directly on us, or because we're a visible
   * child of a selected parent row.
   */
  select(selected: boolean): void {
    if (this.isSelectionEnabled) {
      this.selected = selected;
      if (!selected && this.removed === "soft") {
        // A soft-removed row only stayed active to preserve its selection; once unchecked it is just an unloaded row
        this.removed = "hard";
      }
      this.states.table.recordSelectAllChange(this.row.id, selected);
    }

    if (this.inferSelectedState) {
      for (const child of this.visibleChildren) {
        child.select(selected);
      }
    }
  }

  /** Marks the row as removed from `props.rows`, to potentially become kept. */
  markRemoved(): void {
    // The kept group is never in `props.rows`, so ignore asks to delete it
    if (this.row.kind === KEPT_GROUP) return;
    this.removed = this.selected && this.removed !== "hard" ? "soft" : "hard";
  }

  toggleCollapsed(): void {
    this.collapsed = !this.collapsed;
  }

  /** Pin/unpin this row at runtime. */
  setPinned(pinned: boolean): void {
    this.pinned = pinned;
  }

  /** Toggle this row's runtime pin. */
  togglePinned(): void {
    this.pinned = !this.pinned;
  }

  /** Whether a parent/grandparent is pinned, so this row hoists along with it. */
  get hasPinnedAncestor(): boolean {
    // Reserved rows (i.e. the header) are never pinned, even if `api.pinRow("header")` was called.
    return !!this.parent && ((this.parent.pinned && !this.parent.isReservedKind) || this.parent.hasPinnedAncestor);
  }

  /**
   * How the row is pinned, if at all: "parent" when it hoists with a pinned parent (even if it's also pinned itself,
   * since it can't be unpinned on its own), otherwise "self" when it's pinned. Reserved rows are never pinned.
   */
  get pinnedState(): PinnedState | undefined {
    if (this.hasPinnedAncestor) return "parent";
    if (this.pinned && !this.isReservedKind) return "self";
    return undefined;
  }

  /** Whether the row shows as pinned: pinned itself, or hoisted with a pinned parent. */
  get showsPinned(): boolean {
    return !!this.pinnedState;
  }

  /** Whether this is a selected-but-filtered-out row that we should hoist to the top. */
  get isKept(): boolean {
    // A row that dropped out of `props.rows` while still in `allRowIds` is on an unloaded page (e.g. after clearing a filter resets pagination), not filtered out
    const isSoftRemovedAndHidden = this.removed === "soft" && !this.states.table.isInAllRowIds(this.row.id);
    return (
      this.selected &&
      // Headers, totals, etc., do not need keeping
      !this.isReservedKind &&
      !this.isParent &&
      // Already rendered in the pinned section
      !this.shownInPinnedSection &&
      (!this.isMatched || isSoftRemovedAndHidden)
    );
  }

  /**
   * Whether this row is already in the pinned section.
   *
   * A direct pin stays there even after it leaves `props.rows`. A child hoisted with a pinned parent
   * stays when that parent leaves too (it is still in the parent's children). A child dropped on its
   * own is detached, so it can still be a kept row.
   */
  private get shownInPinnedSection(): boolean {
    if (this.pinned) return true;
    return this.hasPinnedAncestor && (!this.removed || !!this.parent?.children?.includes(this));
  }

  get isLastKeptRow(): boolean {
    if (!this.isKept) return false;
    const { keptRows } = this.states.table;
    return keptRows[keptRows.length - 1] === this;
  }

  get key(): string {
    return rowKey(this.row.kind, this.row.id);
  }

  get kind(): string {
    return this.row.kind;
  }

  get isActive(): boolean {
    return this.states.table.activeRowId === `${this.row.kind}_${this.row.id}`;
  }

  get level(): number {
    // Make the header level -1, so the top-level rows are level 0
    return !this.parent ? -1 : this.parent.level + 1;
  }

  private get inferSelectedState(): boolean {
    return this.row.inferSelectedState !== false;
  }

  /** Whether `select` can change this row; false for `selectable: false` and `disableSelection` rows. */
  private get isSelectionEnabled(): boolean {
    return this.row.selectable !== false && !this.row.disableSelection;
  }

  /** Returns this row and, if we're not collapsed, our children. */
  get selfAndMaybeChildren(): RowState<R>[] {
    // The header always returns all children/top rows, even if collapsed
    if (this.children && (!this.collapsed || this.row.kind === HEADER)) {
      return [this, ...this.visibleSortedChildren.flatMap((c) => c.selfAndMaybeChildren)];
    } else {
      return [this];
    }
  }

  private get visibleChildren(): RowState<R>[] {
    // The keptGroup is special and its children are the dynamically kept rows
    if (this.row.kind === KEPT_GROUP) return this.states.keptRows;
    return (
      this.children?.filter(
        (rs) =>
          // Reserved rows are always visible, even though they're not considered matched.
          // ...except for the kept group: its `isMatched` will become true whenever it has
          // any kept row children, as they will cause its hasDirectlyMatchedChildren to be true.
          // A pinned parent shows despite the filter, so its whole subtree does too.
          (rs.isReservedKind && rs.row.kind !== KEPT_GROUP) ||
          rs.isMatched ||
          rs.isAlwaysVisible ||
          rs.hasPinnedAncestor,
      ) ?? []
    );
  }

  // This is a copy/paste of visibleChildren, but using isDirectlyMatched instead of isMatched
  // to avoid a cycle, i.e.:
  //
  // 1. A parent row evals its own isDirectlyMatched
  // 2. The parent row has a cell that calculates "sum of visible children"
  // 3. To know whether the sum cell matches the filter, "1234", we need to render the cell
  // 4. If rendering the parent cell called `visibleChildren` directly, that method checks
  //    "is the parent directly matched?" (so that child of matched parents are always shown),
  //     but now we've looped--deciding the content of the parent cell itself requires knowing
  //     if the parent cell matched (b/c that controls which children are visible).
  //
  // We side-step this by assuming that the `GridRowApi.getVisibleChildren` can use the
  // slightly-less accurate "my children are visible if they're directly matched".
  private get visibleDirectlyMatchedChildren(): RowState<R>[] {
    if (this.row.kind === KEPT_GROUP) return this.states.keptRows;
    return (
      this.children?.filter(
        (rs) =>
          (rs.isReservedKind && rs.row.kind !== KEPT_GROUP) ||
          rs.isDirectlyMatched ||
          rs.hasDirectlyMatchedChildren ||
          rs.isAlwaysVisible,
      ) ?? []
    );
  }

  /** The `visibleChildren`, but with the current sort config applied. */
  private get visibleSortedChildren(): RowState<R>[] {
    let rows = this.visibleChildren;
    const { sortFn } = this.states.table;
    // We need to make a copy for mobx to see the sort as a change, and also to not mutate
    // the original/unsorted array if we need to revert to the original sort order.
    if (sortFn) rows = [...rows].sort(sortFn);
    return rows;
  }

  private get hasSelectableChildren(): boolean {
    return this.visibleChildren.some((c) => c.isSelectionEnabled);
  }

  /**
   * Returns whether this row should act like a parent.
   *
   * This means "has children" and "does not have inferSelectedState: false"
   * set. I.e. `inferSelectedState: false` allows a parent with children to
   * still act as its own selectable identity.
   *
   * We also check `children.length > 0`, because sometimes pages will calc a
   * row's children as `children = someList.map(...)`, and if the list is empty,
   * they want the row to be selectable.
   */
  private get isParent(): boolean {
    // Check for KEPT_GROUP b/c it has `this.children = []` but we synthesize its children in `visibleChildren`
    return !!this.children && (this.children.length > 0 || this.row.id === KEPT_GROUP) && this.inferSelectedState;
  }

  /**
   * Whether the declarative `row.fixedSort` keeps this row visible through client-side filtering.
   *
   * Named for the behavior (not the prop): `fixedSort` reorders a row within its sibling group and
   * (here) exempts it from the filter — distinct from the runtime sticky `pinned`.
   */
  private get isAlwaysVisible(): boolean {
    return typeof this.row.fixedSort === "string" || (!!this.row.fixedSort && this.row.fixedSort.filter !== true);
  }

  // mobx will cache this getter for us
  public get api(): GridRowApi<R> {
    const rs = this;
    // Copy the GridTableApi + the getVisibleChildren GridRowApi method
    return {
      ...this.states.table.api,
      // The caller can invoke this observable without their own useComputed,
      // b/c we wrap all rows in an observer
      getVisibleChildren(kind?: R["kind"]): GridDataRow<R>[] {
        // Avoid infinite loop if a cell asks for getVisibleChildren while calculating isMatched
        const children = rs.isCalculatingDirectMatch
          ? rs.visibleDirectlyMatchedChildren.map((cs) => cs.row)
          : rs.visibleChildren.map((cs) => cs.row);
        return !kind ? children : children.filter((r) => r.kind === kind);
      },
      getSelectedChildren(kind?: R["kind"]): GridDataRow<R>[] {
        const children = (rs.children ?? []).filter((cs) => cs.isSelected).map((cs) => cs.row);
        return !kind ? children : children.filter((r) => r.kind === kind);
      },
    } as any;
  }

  public get isReservedKind(): boolean {
    return reservedRowKinds.includes(this.row.kind);
  }

  /** A dedicated method to "looking down" recursively, to avoid loops in `isMatched`. */
  private get hasDirectlyMatchedChildren(): boolean {
    // The keptGroup is special and its children are the dynamically kept rows; it also shows for hidden unloaded selections
    if (this.row.kind === KEPT_GROUP) {
      return this.states.keptRows.length > 0 || this.states.table.hiddenUnloadedSelectedCount > 0;
    }
    return !!this.children && this.children.some((c) => c.isDirectlyMatched || c.hasDirectlyMatchedChildren);
  }

  /** A dedicated method to "looking up" recursively, to avoid loops in `isMatched`. */
  private get hasDirectlyMatchedParent(): boolean {
    return !!this.parent && (this.parent.isDirectlyMatched || this.parent.hasDirectlyMatchedParent);
  }

  private get isDirectlyMatched(): boolean {
    this.isCalculatingDirectMatch = true;
    try {
      // Reserved rows like the header can never be directly matched, and treating them
      // as matched currently throws off the header's select all/etc. behavior
      if (this.isReservedKind) return false;
      // Ignore hard-deleted rows, i.e. from `api.deleteRows`; in theory any hard-deleted
      // rows should be removed from `this.children` anyway, by a change to `props.rows`,
      // but just in case the user calls _only_ `api.deleteRows`, and expects the row to
      // go away, go ahead and filter them out here.
      if (this.removed === "hard") return false;
      // Reacts to either search state or visibleColumns state changing
      const { visibleColumns, search } = this.states.table;
      return search.every((term) =>
        visibleColumns
          .map((c) => applyRowFn(c, this.row, this.api, 0, false))
          .some((maybeContent) => matchesFilter(maybeContent, term)),
      );
    } finally {
      this.isCalculatingDirectMatch = false;
    }
  }

  /** Used by node when doing `console.log(rs)`. */
  [Symbol.for("nodejs.util.inspect.custom")](): string {
    return `RowState@${this.row.id}`;
  }
}

/** A row element's React key. */
export function rowKey(kind: string, id: string): string {
  return `${kind}-${id}`;
}
