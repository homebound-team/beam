import { ObservableMap, runInAction } from "mobx";
import { useEffect, useMemo } from "react";
import { flushSync } from "react-dom";
import type { GridDataRow } from "src/components/Table/components/Row";
import {
  attachPointerDrag,
  flipRows,
  liftRowGroup,
  type RowDragPreview,
  type RowRect,
  snapshotRowRects,
} from "src/components/Table/rowDrag/rowDragDom";
import {
  type DropSlot,
  dropSlots,
  nearestSlot,
  type RowDropEvent,
  rowsAfterDrop,
} from "src/components/Table/rowDrag/rowDrop";
import type { Kinded, RenderAs } from "src/components/Table/types";
import type { RowState } from "src/components/Table/utils/RowState";
import type { TableState } from "src/components/Table/utils/TableState";
import { reservedRowKinds } from "src/components/Table/utils/utils";
import { Css, type Properties, Tokens } from "src/Css";
import { isPromise } from "src/utils/helpers";

/** Configures row drag-and-drop reordering on `GridTable`. */
export type GridTableDragAndDrop<R extends Kinded> = {
  /** Called after a row drag commits with the moved `row`, the flat `order`, and rebuilt `rows`. */
  onDrop: (event: RowDropEvent<R>) => void | Promise<unknown>;
  /** Whether a row can be dragged. Defaults to `true` for all non-reserved rows. */
  canDrag?: (row: GridDataRow<R>) => boolean;
  /**
   * Whether a group row (a row with `children` defined) accepts `draggedRow` as a child. Defaults to `true`.
   *
   * Returning `false` for a row's own parent locks that row: it cannot be dragged out of the group or reordered within it.
   *
   * Compare `draggedRow` to `group` to limit where a row can move. Pass `withinOwnGroup` to keep each row within its
   * current parent.
   */
  canDropInto?: (group: GridDataRow<R>, draggedRow: GridDataRow<R>) => boolean;
};

/**
 * Whether `row` can be dragged.
 *
 * Reserved kinds and rows whose own parent refuses them in `canDropInto` cannot be dragged; otherwise `canDrag` decides
 * and defaults to `true`.
 */
export function isDraggableRow<R extends Kinded>(
  row: GridDataRow<R>,
  canDrag: ((row: GridDataRow<R>) => boolean) | undefined,
  parentRow?: GridDataRow<R>,
  canDropInto?: (group: GridDataRow<R>, draggedRow: GridDataRow<R>) => boolean,
): boolean {
  if (reservedRowKinds.includes(row.kind)) return false;
  if (parentRow && canDropInto && !canDropInto(parentRow, row)) return false;
  return canDrag ? canDrag(row) : true;
}

/** What one row draws while a drag is in progress. */
export type RowDragMark = {
  /** The grabbed row, or a visible child that moves with it. */
  dragging: boolean;
  /** Hidden while a pointer drag carries the stack under the cursor. */
  lifted: boolean;
  /** The gap drawn above or below this row. */
  gap: { edge: "above" | "below"; height: number } | undefined;
};

type DragSession = {
  activeId: string;
  viaKeyboard: boolean;
  /** The grabbed row and its visible descendants, in visual order. */
  draggedRowIds: string[];
  /** The last visible row in each row's subtree. A gap after an expanded group draws below that row. */
  lastVisibleOf: ReadonlyMap<string, string>;
  slots: DropSlot[];
  slotIndex: number;
  /** Row edges measured before the dragged rows lifted or any gap opened, shifted as the list scrolls. */
  startRects: Map<string, RowRect>;
  preview: RowDragPreview | undefined;
  /** Removes the document listeners and the preview. */
  detach: () => void;
};

const defaultGapHeight = 40;

/**
 * One table's row drag: the grabbed row, the slot it would land in, and the marks each row draws.
 *
 * Rows register their element through `elementRef`, so the drag only measures rows of its own table.
 */
export class RowDragState<R extends Kinded> {
  /** Marks for rows that draw something during a drag. Each row reads only its own key. */
  readonly marks = new ObservableMap<string, RowDragMark>();
  private config: GridTableDragAndDrop<R> | undefined;
  private readonly table: TableState<R>;
  private readonly elements = new Map<string, HTMLElement>();
  private session: DragSession | undefined = undefined;

  constructor(table: TableState<R>) {
    this.table = table;
  }

  setConfig(config: GridTableDragAndDrop<R>): void {
    this.config = config;
  }

  /** Whether a drag can start: the table rows are currently in data order. */
  get canReorder(): boolean {
    return this.disabledReason === undefined;
  }

  /** Why a drag can't start, or `undefined` when drag is allowed. */
  get disabledReason(): string | undefined {
    const { search, sortState, sortConfig, pinnedRows } = this.table;
    if (search.length > 0) return "Clear the search to reorder rows";
    if (sortState && sortConfig?.on === "client") return "Clear the sort to reorder rows";
    if (pinnedRows.length > 0) return "Unpin rows to reorder";
    return undefined;
  }

  /** A ref callback that registers a row's element while it is mounted. */
  elementRef(rowId: string): (el: HTMLElement | null) => void {
    return (el) => {
      if (el) this.elements.set(rowId, el);
      else this.elements.delete(rowId);
    };
  }

  /** Starts a pointer drag: the dragged rows follow the cursor until pointer up, pointer cancel, or Escape. */
  beginPointerDrag(rowId: string, clientY: number): void {
    if (!this.startDragSession(rowId, false, clientY)) return;
    const session = this.session;
    if (!session) return;
    const detachListeners = attachPointerDrag(this.elements.get(rowId), clientY, {
      onMove: (y) => {
        session.preview?.move(y);
        this.updateSlotForPointer(y);
      },
      onScroll: (deltaY, lastClientY) => {
        this.shiftStartRectsForScroll(deltaY);
        this.updateSlotForPointer(lastClientY);
      },
      onCommit: () => this.commit(),
      onCancel: () => this.cancel(),
    });
    session.detach = () => {
      detachListeners();
      session.preview?.destroy();
    };
  }

  /** Keyboard contract matches DnDGrid: Space grabs, arrows move, Enter/Space commits, Escape cancels. */
  handleKeyDown(rowId: string, event: { key: string; preventDefault: () => void }): void {
    const isSpace = event.key === " ";
    const session = this.session;
    if (isSpace && !session) {
      if (!this.canReorder) return;
      event.preventDefault();
      this.startDragSession(rowId, true);
      return;
    }
    if (!session || session.activeId !== rowId || !session.viaKeyboard) return;

    if (event.key === "Escape") {
      event.preventDefault();
      this.cancel();
    } else if (event.key === "Enter" || isSpace || event.key === "Tab") {
      if (event.key !== "Tab") event.preventDefault();
      this.commit();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      if (session.slots.length === 0) return;
      const delta = event.key === "ArrowUp" ? -1 : 1;
      const nextIndex = Math.min(session.slots.length - 1, Math.max(0, session.slotIndex + delta));
      // Already at the first or last slot; skip layout snapshot, FLIP, and mark updates.
      if (nextIndex === session.slotIndex) return;
      const before = this.measureVisibleRowRects();
      flushSync(() => this.setActiveSlot(nextIndex));
      flipRows(this.elements, before);
    }
  }

  /** Cancels a keyboard drag when focus leaves the grabbed row's handle. */
  handleBlur(rowId: string): void {
    if (this.session?.viaKeyboard && this.session.activeId === rowId) this.cancel();
  }

  /** Commits the current slot optimistically and notifies `onDrop`. Reverts if `onDrop` throws or rejects. */
  commit(): void {
    const session = this.session;
    if (!session) return;
    const { activeId } = session;
    const slot = session.slots[session.slotIndex];
    const before = this.measureVisibleRowRects();
    this.endDragSession();
    const config = this.config;
    if (!slot || !config) return;
    const event = rowsAfterDrop(this.table.dataRows, activeId, slot, config.canDropInto);
    if (!event) return;
    // Update the table synchronously so the row stays in place while the parent or server settles, and slide rows in the same frame.
    flushSync(() => this.table.applyOptimisticRowOrder(event.order));
    flipRows(this.elements, before);
    let result: void | Promise<unknown>;
    try {
      result = config.onDrop(event);
    } catch (error) {
      this.table.revertOptimisticRowOrder(event.order);
      throw error;
    }
    if (isPromise(result)) {
      result.catch(() => {
        this.table.revertOptimisticRowOrder(event.order);
      });
    }
  }

  cancel(): void {
    this.endDragSession();
  }

  /** Ends any drag in progress and removes its listeners. Called when the table unmounts. */
  dispose(): void {
    this.cancel();
  }

  private startDragSession(rowId: string, viaKeyboard: boolean, clientY?: number): boolean {
    if (this.session || !this.canReorder) return false;
    const visible = this.table.visibleRows;
    const index = visible.findIndex((rs) => rs.row.id === rowId);
    if (
      index === -1 ||
      !isDraggableRow(visible[index].row, this.config?.canDrag, visible[index].parent?.row, this.config?.canDropInto)
    ) {
      return false;
    }

    let end = index;
    while (end + 1 < visible.length && visible[end + 1].level > visible[index].level) end++;
    const draggedRows = visible.slice(index, end + 1);
    const draggedRowEls = draggedRows.flatMap((rs) => {
      const el = this.elements.get(rs.row.id);
      return el ? [el] : [];
    });
    const startRects = snapshotRowRects(this.elements, new Set());
    const preview = clientY === undefined ? undefined : liftRowGroup(draggedRowEls, clientY);

    const draggedRowIds = draggedRows.map((rs) => rs.row.id);
    const lastVisibleOf = lastVisibleDescendants(visible);
    const slots = dropSlots(this.table.dataRows, rowId, new Set(this.table.collapsedIds), this.config?.canDropInto);
    const homeIndex = slots.findIndex((slot) => slot.overId === rowId);
    this.session = {
      activeId: rowId,
      viaKeyboard,
      draggedRowIds,
      lastVisibleOf,
      slots,
      slotIndex: homeIndex,
      startRects,
      preview,
      detach: () => {},
    };
    this.syncRowMarks();
    return true;
  }

  private endDragSession(): void {
    const session = this.session;
    if (!session) return;
    this.session = undefined;
    session.detach();
    this.syncRowMarks();
  }

  private updateSlotForPointer(clientY: number): void {
    const session = this.session;
    if (!session || session.viaKeyboard) return;
    this.measureUnmeasuredRows(session);
    const nextSlot = nearestSlot(session.slots, (candidate) => slotGapY(session, candidate), clientY);
    const nextIndex = nextSlot ? session.slots.indexOf(nextSlot) : -1;
    if (nextIndex === session.slotIndex) return;
    const before = this.measureVisibleRowRects();
    flushSync(() => this.setActiveSlot(nextIndex));
    flipRows(this.elements, before);
  }

  private shiftStartRectsForScroll(deltaY: number): void {
    const session = this.session;
    if (!session) return;
    for (const [id, rect] of session.startRects) {
      session.startRects.set(id, { top: rect.top - deltaY, bottom: rect.bottom - deltaY });
    }
  }

  /** Measures rows that mounted after the drag began, such as virtual rows scrolled into view. */
  private measureUnmeasuredRows(session: DragSession): void {
    for (const [id, el] of this.elements) {
      if (session.startRects.has(id)) continue;
      const rect = el.getBoundingClientRect();
      session.startRects.set(id, { top: rect.top, bottom: rect.bottom });
    }
  }

  private setActiveSlot(index: number): void {
    const session = this.session;
    if (!session || index === session.slotIndex) return;
    session.slotIndex = index;
    this.syncRowMarks();
  }

  /** Live viewport rects of mounted rows, excluding lifted rows that no longer hold space in the list. */
  private measureVisibleRowRects(): Map<string, RowRect> {
    const session = this.session;
    const lifted = session?.preview ? new Set(session.draggedRowIds) : new Set<string>();
    return snapshotRowRects(this.elements, lifted);
  }

  private syncRowMarks(): void {
    const next = this.session ? this.buildRowMarks(this.session) : new Map<string, RowDragMark>();
    runInAction(() => {
      for (const id of this.marks.keys()) {
        if (!next.has(id)) this.marks.delete(id);
      }
      for (const [id, mark] of next) {
        if (!isSameRowMark(this.marks.get(id), mark)) this.marks.set(id, mark);
      }
    });
  }

  private buildRowMarks(session: DragSession): Map<string, RowDragMark> {
    const marks = new Map<string, RowDragMark>();
    const lifted = !!session.preview;
    const height = session.preview?.height || draggedRowsHeight(session) || defaultGapHeight;
    for (const id of session.draggedRowIds) mergeRowMark(marks, id, { dragging: true, lifted });

    // A keyboard drag keeps the row visible at home, so skip drawing a duplicate gap until it moves off home.
    const slot = session.slots[session.slotIndex];
    if (slot && (lifted || slot.overId !== session.activeId)) {
      const anchor = gapAnchorFor(session, slot);
      mergeRowMark(marks, anchor.rowId, { gap: { edge: anchor.edge, height } });
    }
    return marks;
  }
}

/** Owns one table's `RowDragState`, returning `undefined` while `dragAndDrop` is unset so rows skip drag overhead. */
export function useRowDrag<R extends Kinded>(
  tableState: TableState<R>,
  config: GridTableDragAndDrop<R> | undefined,
): RowDragState<R> | undefined {
  const hasConfig = !!config;
  const state = useMemo(() => (hasConfig ? new RowDragState(tableState) : undefined), [tableState, hasConfig]);
  useEffect(() => {
    if (state && config) state.setConfig(config);
  }, [state, config]);
  useEffect(() => () => state?.dispose(), [state]);
  return state;
}

const draggingRowCss = Css.add("outline", `2px solid ${Tokens.FieldBorderFocus}`).add("outlineOffset", "-2px").$;
// Virtuoso rejects 0px items ("Zero-sized element"), so collapse lifted virtual rows to 1px instead of display:none.
const liftedVirtualRowCss = Css.hPx(1).mh0.maxhPx(1).oh.vh.pen.$;

/** Truss styles that paint a row's drag state. */
export function rowDragCss(mark: RowDragMark | undefined, as?: RenderAs): Properties | undefined {
  if (!mark) return undefined;
  if (mark.lifted) return as === "virtual" ? liftedVirtualRowCss : Css.dn.$;
  if (mark.dragging) return draggingRowCss;
  return undefined;
}

/** Combined height of the dragged rows from `startRects`, used when a keyboard drag has no lifted preview. */
function draggedRowsHeight(session: DragSession): number {
  let top = Infinity;
  let bottom = -Infinity;
  for (const id of session.draggedRowIds) {
    const rect = session.startRects.get(id);
    if (!rect) continue;
    if (rect.top < top) top = rect.top;
    if (rect.bottom > bottom) bottom = rect.bottom;
  }
  return bottom > top ? bottom - top : 0;
}

function gapAnchorRowId(lastVisibleOf: ReadonlyMap<string, string>, slot: DropSlot): string {
  return slot.place === "before" ? slot.overId : (lastVisibleOf.get(slot.overId) ?? slot.overId);
}

/** The row a slot draws its gap against, and which edge of that row. */
function gapAnchorFor(session: DragSession, slot: DropSlot): { rowId: string; edge: "above" | "below" } {
  return { rowId: gapAnchorRowId(session.lastVisibleOf, slot), edge: slot.place === "before" ? "above" : "below" };
}

/** The viewport y of a slot's gap, from the layout measured at drag start. */
function slotGapY(session: DragSession, slot: DropSlot): number | undefined {
  const { rowId, edge } = gapAnchorFor(session, slot);
  const rect = session.startRects.get(rowId);
  if (!rect) return undefined;
  return edge === "above" ? rect.top : rect.bottom;
}

/** For each visible row, the id of the last visible row in its subtree. A row with no visible children maps to itself. */
function lastVisibleDescendants<R extends Kinded>(rows: RowState<R>[]): Map<string, string> {
  const last = new Map<string, string>();
  const open: RowState<R>[] = [];
  rows.forEach((rs, index) => {
    let closed = open[open.length - 1];
    while (closed && closed.level >= rs.level) {
      open.pop();
      last.set(closed.row.id, rows[index - 1].row.id);
      closed = open[open.length - 1];
    }
    open.push(rs);
  });
  const tail = rows[rows.length - 1];
  for (const rs of open) last.set(rs.row.id, tail.row.id);
  return last;
}

/** Whether two marks paint the same, so an unchanged row is not re-rendered. */
function isSameRowMark(a: RowDragMark | undefined, b: RowDragMark): boolean {
  return (
    !!a &&
    a.dragging === b.dragging &&
    a.lifted === b.lifted &&
    a.gap?.edge === b.gap?.edge &&
    a.gap?.height === b.gap?.height
  );
}

function mergeRowMark(marks: Map<string, RowDragMark>, id: string, patch: Partial<RowDragMark>): void {
  const current = marks.get(id) ?? { dragging: false, lifted: false, gap: undefined };
  marks.set(id, { ...current, ...patch });
}
