import type { GridDataRow } from "src/components/Table/components/Row";
import type { Kinded } from "src/components/Table/types";
import { reservedRowKinds } from "src/components/Table/utils/utils";

/** One data row in the order produced by a committed drop. */
export type DroppedRow = {
  id: string;
  /** Parent row id. Absent for a top-level row. */
  parentId: string | undefined;
};

/** Passed to `GridTable.dragAndDrop.onDrop` when a row drag commits. */
export type RowDropEvent<R extends Kinded> = {
  /** The row that was moved. */
  row: GridDataRow<R>;
  /** Every data row's `{ id, parentId }` in the new data order. */
  order: DroppedRow[];
  /** `rows` rebuilt in the new order, preserving header/totals chrome. */
  rows: GridDataRow<R>[];
};

export type DropPlace = "before" | "after" | "into";

/** Where a drag will land. `into` is an empty accepting group. */
export type DropSlot = {
  overId: string;
  place: DropPlace;
};

type RowTreeNode<R extends Kinded> = {
  id: string;
  row: GridDataRow<R>;
  children: RowTreeNode<R>[];
};

type LocatedRowNode<R extends Kinded> = {
  node: RowTreeNode<R>;
  list: RowTreeNode<R>[];
  index: number;
  parent: RowTreeNode<R> | undefined;
  depth: number;
};

/**
 * The drop result after moving `activeId` to `slot`.
 *
 * Rows stay at their own hierarchy depth: a row can reorder among siblings or move into another parent at the same
 * depth, never up or down a level. Returns `undefined` when the drop is refused or would not change the tree.
 */
export function rowsAfterDrop<R extends Kinded>(
  rows: GridDataRow<R>[],
  activeId: string,
  slot: DropSlot,
  canDropInto?: (group: GridDataRow<R>, draggedRow: GridDataRow<R>) => boolean,
): RowDropEvent<R> | undefined {
  const roots = toTreeNodes(rows);
  const active = findRowTreeNode(roots, activeId);
  const target = findRowTreeNode(roots, slot.overId);
  if (!active || !target) return undefined;
  if (active.node.id === target.node.id || isDescendant(active.node, target.node.id)) return undefined;
  const activeRow = active.node.row;
  if (active.parent && !acceptsDrop(active.parent.row, activeRow, canDropInto)) return undefined;

  let destList: RowTreeNode<R>[];
  let destIndex: number;
  if (slot.place === "into") {
    if (target.depth + 1 !== active.depth || !acceptsDrop(target.node.row, activeRow, canDropInto)) return undefined;
    destList = target.node.children;
    destIndex = 0;
  } else {
    if (target.depth !== active.depth) return undefined;
    if (target.parent && !acceptsDrop(target.parent.row, activeRow, canDropInto)) return undefined;
    destList = target.list;
    destIndex = target.index + (slot.place === "after" ? 1 : 0);
  }

  if (active.list === destList && active.index < destIndex) destIndex -= 1;
  if (active.list === destList && active.index === destIndex) return undefined;

  active.list.splice(active.index, 1);
  destList.splice(destIndex, 0, active.node);
  return {
    row: active.node.row,
    order: flattenRowOrder(roots, undefined),
    rows: preserveReservedRows(rows, toGridDataRows(roots)),
  };
}

/** Fingerprint of the data rows' current id/parent order, used to tell whether incoming `props.rows` changed order. */
export function rowOrderKey<R extends Kinded>(rows: GridDataRow<R>[]): string {
  return flattenRowOrder(toTreeNodes(rows), undefined)
    .map(({ id, parentId }) => `${id}\0${parentId ?? ""}`)
    .join("\n");
}

/** Rebuilds `rows` into `order` using the latest row objects from `rows`, keeping reserved chrome rows in place. */
export function applyRowOrder<R extends Kinded>(
  rows: GridDataRow<R>[],
  order: readonly DroppedRow[],
): GridDataRow<R>[] {
  const byId = new Map<string, GridDataRow<R>>();
  const visit = (list: GridDataRow<R>[]) => {
    for (const row of list) {
      byId.set(row.id, row);
      if (row.children) visit(row.children);
    }
  };
  visit(rows);
  const childIds = new Map<string | undefined, string[]>();
  for (const { id, parentId } of order) {
    const ids = childIds.get(parentId) ?? [];
    ids.push(id);
    childIds.set(parentId, ids);
  }
  const build = (parentId: string | undefined): GridDataRow<R>[] =>
    (childIds.get(parentId) ?? []).flatMap((id) => {
      const row = byId.get(id);
      if (!row) return [];
      const children = row.children ? build(id) : undefined;
      return [children ? { ...row, children } : row];
    });
  return preserveReservedRows(rows, build(undefined));
}

/**
 * Every legal slot for `activeId`, in visual order, including `activeId`'s own starting position (`{ overId: activeId, place: "before" }`).
 *
 * Only slots at `activeId`'s own hierarchy depth are offered. A collapsed group keeps its own slots but hides its
 * children. Adjacent neighbor slots that duplicate the row's own position are left out.
 */
export function dropSlots<R extends Kinded>(
  rows: GridDataRow<R>[],
  activeId: string,
  collapsedIds: ReadonlySet<string> = new Set(),
  canDropInto?: (group: GridDataRow<R>, draggedRow: GridDataRow<R>) => boolean,
): DropSlot[] {
  const roots = toTreeNodes(rows);
  const active = findRowTreeNode(roots, activeId);
  if (!active || (active.parent && !acceptsDrop(active.parent.row, active.node.row, canDropInto))) return [];
  const activeDepth = active.depth;
  const activeRow = active.node.row;
  const candidates: DropSlot[] = [];

  // Dropping just before the next sibling, or just after the previous one, duplicates the row's own home slot.
  const isNoOpBefore = (list: RowTreeNode<R>[], index: number) => list === active.list && index === active.index + 1;
  const isNoOpAfter = (list: RowTreeNode<R>[], index: number) => list === active.list && index === active.index - 1;

  function walk(list: RowTreeNode<R>[], parent: RowTreeNode<R> | undefined, depth: number) {
    if (parent?.id === activeId) return;
    const parentAccepts = !parent || acceptsDrop(parent.row, activeRow, canDropInto);
    const canLandAsSibling = depth === activeDepth && parentAccepts;

    for (let index = 0; index < list.length; index++) {
      const node = list[index];
      if (node.id === activeId) {
        candidates.push({ overId: activeId, place: "before" });
      } else if (canLandAsSibling && !isNoOpBefore(list, index)) {
        candidates.push({ overId: node.id, place: "before" });
      }
      const isGroup = node.row.children !== undefined;
      if (!isGroup || collapsedIds.has(node.id) || node.id === activeId || depth >= activeDepth) continue;
      if (node.children.length === 0) {
        if (depth + 1 === activeDepth && acceptsDrop(node.row, activeRow, canDropInto)) {
          candidates.push({ overId: node.id, place: "into" });
        }
      } else {
        walk(node.children, node, depth + 1);
      }
    }

    const lastIndex = list.length - 1;
    const last = list[lastIndex];
    if (last && canLandAsSibling && last.id !== activeId && !isNoOpAfter(list, lastIndex)) {
      candidates.push({ overId: last.id, place: "after" });
    }
  }

  walk(roots, undefined, 0);
  return candidates;
}

/**
 * The slot whose gap sits closest to `clientY`. Ties go to the earlier slot, and slots without a measured gap are skipped.
 */
export function nearestSlot(
  slots: readonly DropSlot[],
  gapY: (slot: DropSlot) => number | undefined,
  clientY: number,
): DropSlot | undefined {
  let best: DropSlot | undefined;
  let bestDistance = Infinity;
  for (const slot of slots) {
    const y = gapY(slot);
    if (y === undefined) continue;
    const distance = Math.abs(y - clientY);
    if (distance < bestDistance) {
      best = slot;
      bestDistance = distance;
    }
  }
  return best;
}

/** A `canDropInto` that keeps each row within its current parent. */
export function withinOwnGroup<R extends Kinded>(group: GridDataRow<R>, draggedRow: GridDataRow<R>): boolean {
  return !!group.children?.some((row) => row.id === draggedRow.id);
}

/** Keeps leading and trailing reserved rows (e.g. header, totals) around the reordered top-level data rows. */
function preserveReservedRows<R extends Kinded>(rows: GridDataRow<R>[], dataRows: GridDataRow<R>[]): GridDataRow<R>[] {
  const firstData = rows.findIndex((row) => !reservedRowKinds.includes(row.kind));
  if (firstData === -1) return [...rows, ...dataRows];
  const leading = rows.slice(0, firstData);
  const trailing = rows.slice(firstData).filter((row) => reservedRowKinds.includes(row.kind));
  return [...leading, ...dataRows, ...trailing];
}

function toTreeNodes<R extends Kinded>(rows: GridDataRow<R>[]): RowTreeNode<R>[] {
  const nodes: RowTreeNode<R>[] = [];
  for (const row of rows) {
    if (reservedRowKinds.includes(row.kind)) continue;
    nodes.push({ id: row.id, row, children: toTreeNodes(row.children ?? []) });
  }
  return nodes;
}

function findRowTreeNode<R extends Kinded>(
  nodes: RowTreeNode<R>[],
  id: string,
  parent?: RowTreeNode<R>,
  depth = 0,
): LocatedRowNode<R> | undefined {
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    if (node.id === id) return { node, list: nodes, index, parent, depth };
    const child = findRowTreeNode(node.children, id, node, depth + 1);
    if (child) return child;
  }
  return undefined;
}

function isDescendant<R extends Kinded>(parent: RowTreeNode<R>, targetId: string): boolean {
  return parent.children.some((child) => child.id === targetId || isDescendant(child, targetId));
}

function flattenRowOrder<R extends Kinded>(nodes: RowTreeNode<R>[], parentId: string | undefined): DroppedRow[] {
  const dropped: DroppedRow[] = [];
  for (const node of nodes) {
    dropped.push({ id: node.id, parentId });
    dropped.push(...flattenRowOrder(node.children, node.id));
  }
  return dropped;
}

/** Whether `group` accepts `draggedRow` as a child. Defaults to `true` without `canDropInto`. */
function acceptsDrop<R extends Kinded>(
  group: GridDataRow<R>,
  draggedRow: GridDataRow<R>,
  canDropInto: ((group: GridDataRow<R>, draggedRow: GridDataRow<R>) => boolean) | undefined,
): boolean {
  return canDropInto ? canDropInto(group, draggedRow) : true;
}

function toGridDataRows<R extends Kinded>(nodes: RowTreeNode<R>[]): GridDataRow<R>[] {
  return nodes.map((node) => (node.row.children ? { ...node.row, children: toGridDataRows(node.children) } : node.row));
}
