import { CollapseToggle } from "src/components/Table/components/CollapseToggle";
import type { GridDataRow } from "src/components/Table/components/Row";
import { RowActionsCell } from "src/components/Table/components/RowActionsCell";
import { SelectToggle } from "src/components/Table/components/SelectToggle";
import type { GridTableApi } from "src/components/Table/GridTableApi";
import type { ResizedWidths } from "src/components/Table/hooks/useColumnResizing";
import { RowDragHandle } from "src/components/Table/rowDrag/RowDragHandle";
import {
  type DragHandleColumnDef,
  type GridColumn,
  type GridColumnWithId,
  type Kinded,
  nonKindGridColumnKeys,
  type RowActionsColumnDef,
} from "src/components/Table/types";
import { getColumnNameOrHeader, withDefaultName } from "src/components/Table/utils/columnNames";
import { beamRowActionsColumnId, isKindPinnable, resolveRowActions } from "src/components/Table/utils/rowActions";
import { emptyCell, reservedRowKinds } from "src/components/Table/utils/utils";
import { pageContentGutterPx } from "src/layouts/layoutSpacing";
import { isFunction } from "src/utils/helpers";
import { newMethodMissingProxy } from "src/utils/useTestIds";

/**
 * Tags each leaf with one group id and label. Spread the result into `columns`.
 * The span follows visible leaves. A leaf `name` is prefixed with the group label.
 */
export function groupColumns<T extends Kinded>(opts: {
  id: string;
  header: string;
  columns: Array<Omit<GridColumn<T>, "groupHeader">>;
}): GridColumn<T>[] {
  const { id, header, columns } = opts;
  return columns.map(
    (column) =>
      ({
        canHide: true,
        initHidden: false,
        ...column,
        groupId: id,
        groupLabel: header,
        groupHeader: header,
        name: prefixGroupColumnName(header, getColumnNameOrHeader(column)),
      }) as GridColumn<T>,
  );
}

/** Edit Columns has no group row, so the leaf name carries the group label. */
function prefixGroupColumnName(groupLabel: string, name: string | undefined): string | undefined {
  if (!name || name.startsWith(`${groupLabel}: `)) return name;
  return `${groupLabel}: ${name}`;
}

/** Drops the `groupColumns` prefix so "The Sycamore: Cost" groups with "Cost". */
export function leafColumnName<T extends Kinded>(column: Pick<GridColumn<T>, "name" | "groupLabel">): string {
  const { name, groupLabel } = column;
  const prefix = groupLabel ? `${groupLabel}: ` : undefined;
  if (name && prefix && name.startsWith(prefix)) return name.slice(prefix.length);
  return name!;
}

/** Provides default styling for a GridColumn representing a Date. */
export function column<T extends Kinded>(columnDef: GridColumn<T>): GridColumn<T> {
  return { canHide: true, initHidden: false, ...columnDef };
}

/** Provides default styling for a GridColumn representing a Date. */
export function dateColumn<T extends Kinded>(columnDef: GridColumn<T>): GridColumn<T> {
  return { canHide: true, initHidden: false, ...columnDef, align: "left" };
}

/**
 * Provides default styling for a GridColumn representing a Numeric value (Price, percentage, PO #, etc.). */
export function numericColumn<T extends Kinded>(columnDef: GridColumn<T>): GridColumn<T> {
  return { canHide: true, initHidden: false, ...columnDef, align: "right" };
}

/** Provides default styling for a GridColumn whose body cells contain fields. */
export function fieldColumn<T extends Kinded>(columnDef: GridColumn<T>): GridColumn<T> {
  return { canHide: true, initHidden: false, ...columnDef, isField: true };
}

/** Provides default styling for a GridColumn representing an Action. */
export function actionColumn<T extends Kinded>(columnDef: GridColumn<T>): GridColumn<T> {
  return { clientSideSort: false, ...columnDef, align: "center", isAction: true, wrapAction: false };
}

/**
 * Provides a column of row actions and a pin toggle, which ends in a "overflow" menu.
 *
 * Each row `kind` gets a `GridRowActionsConfig`, static or computed from the row, i.e.
 * `rowActionsColumn<Row>({ pinnable: true, data: (data, { row }) => ({ actions: [...] }) })`.
 * Kinds that aren't listed or pinnable (and reserved kinds like the header) get an empty cell.
 *
 * `pinnable` gives every row a pin (`true`) or only rows of the listed kinds. The column isn't sticky unless `sticky`
 * or `pinnable` is set: then it sticks to the right, so the pin stays in reach.
 *
 * Up to 3 buttons show, the pin and the "overflow" menu included; phone-sized screens show only the pin and the menu.
 * The pin is always an icon. Unless `w` is set, the column is sized for 3 buttons (2 on phone-sized screens).
 */
export function rowActionsColumn<T extends Kinded>(def: RowActionsColumnDef<T>): GridColumn<T> {
  const { pinnable } = def;
  const hasPins = pinnable === true || (Array.isArray(pinnable) && pinnable.length > 0);
  const base = {
    ...nonKindDefaults(),
    id: beamRowActionsColumnId,
    clientSideSort: false,
    align: "right",
    sticky: def.sticky || hasPins ? "right" : undefined,
    w: def.w,
    wrapAction: false,
    isAction: true,
    canHide: false,
    header: emptyCell,
    totals: emptyCell,
    expandableHeader: emptyCell,
    groupHeader: emptyCell,
  };
  // Listed and pinnable kinds draw their config and pin; the rest (and reserved kinds) stay empty
  return newMethodMissingProxy(base, (kind) =>
    kind in def || isKindPinnable(pinnable, kind)
      ? (_data: unknown, { row, api }: { row: GridDataRow<T>; api: GridTableApi<T> }) => (
          <RowActionsCell
            row={row}
            config={resolveRowActions(def, row, api)}
            pinnable={isKindPinnable(pinnable, row.kind)}
          />
        )
      : emptyCell,
  ) as GridColumn<T>;
}

/**
 * Gives a `rowActionsColumn` without its own `w` the table's width for the current breakpoint.
 *
 * Wraps the column instead of setting `w` on it, so the caller's column is untouched and can be resized again later.
 */
export function withRowActionsWidth<T extends Kinded>(columns: GridColumn<T>[], widthPx: number): GridColumn<T>[] {
  return columns.map((column) =>
    column.id === beamRowActionsColumnId && column.w === undefined
      ? new Proxy(column, { get: (target, key) => (key === "w" ? `${widthPx}px` : Reflect.get(target, key)) })
      : column,
  );
}

/** Stable ids for the row control columns (drag handle, select, collapse). These aren't layout columns. */
export const beamDragHandleColumnId = "beamDragHandleColumn";
export const beamSelectColumnId = "beamSelectColumn";
export const beamCollapseColumnId = "beamCollapseColumn";

/**
 * Provides default styling for a GridColumn containing a checkbox.
 *
 * We allow either no `columnDef` or a partial one (i.e. totals shouldn't show a `SelectToggle`).
 * This column isn't laid out — the checkbox is drawn in the first content cell, so `w` is ignored.
 */
export function selectColumn<T extends Kinded>(columnDef?: Partial<GridColumn<T>>): GridColumn<T> {
  const base = {
    ...nonKindDefaults(),
    id: beamSelectColumnId,
    clientSideSort: false,
    align: "center",
    wrapAction: false,
    isAction: true,
    // Select Column should not display the select toggle for group, expandable, or totals header rows.
    expandableHeader: emptyCell,
    groupHeader: emptyCell,
    totals: emptyCell,
    // Use any of the user's per-row kind methods if they have them.
    ...columnDef,
  };
  // Use newMethodMissingProxy so the user can use whatever kinds they want, i.e. `myRowKind: () => ...Toggle... `
  return newMethodMissingProxy(base, (key) => {
    return (data: any, { row }: { row: GridDataRow<any> }) => ({
      content: <SelectToggle id={row.id} disabled={row.selectable === false || row.disableSelection} />,
    });
  }) as any;
}

/**
 * Provides default styling for a GridColumn containing a collapse icon.
 *
 * We allow either no `columnDef` or a partial one (i.e. totals shouldn't show a `CollapseToggle`).
 * This column isn't laid out — the chevron is drawn in the first content cell, so `w` is ignored.
 */
export function collapseColumn<T extends Kinded>(columnDef?: Partial<GridColumn<T>>): GridColumn<T> {
  const base = {
    ...nonKindDefaults(),
    id: beamCollapseColumnId,
    clientSideSort: false,
    align: "center",
    wrapAction: false,
    isAction: true,
    // Collapse Column should not display the collapse toggle for group, expandable, or totals header rows.
    expandableHeader: emptyCell,
    groupHeader: emptyCell,
    totals: emptyCell,
    ...columnDef,
  };
  // Use newMethodMissingProxy so the user can use whatever kinds they want, i.e. `myRowKind: () => ...Collapse... `
  return newMethodMissingProxy(base, (key) => {
    return (data: any, { row }: { row: GridDataRow<any> }) => ({
      content: <CollapseToggle row={row} />,
    });
  }) as any;
}

export const layoutGutterLeftColumnId = "beamLayoutGutterLeft";
export const layoutGutterRightColumnId = "beamLayoutGutterRight";

/** True for columns that display row data (not action controls or layout gutters). */
export function isContentColumn(column: Pick<GridColumn<Kinded>, "isAction" | "isLayoutGutter">): boolean {
  return !column.isAction && !column.isLayoutGutter;
}

/** Drag handle, select, and collapse stay in the column API, but we don't give them a layout slot. Each row draws them in the first content cell. */
export function isRowControlColumn(column: { id: string }): boolean {
  return column.id === beamDragHandleColumnId || column.id === beamSelectColumnId || column.id === beamCollapseColumnId;
}

/** Drag handle, collapse, then select, no matter the order they were declared in. */
export function rowControlColumns<T extends Kinded>(columns: readonly GridColumnWithId<T>[]): GridColumnWithId<T>[] {
  const drag = columns.find((column) => column.id === beamDragHandleColumnId);
  const collapse = columns.find((column) => column.id === beamCollapseColumnId);
  const select = columns.find((column) => column.id === beamSelectColumnId);
  return [drag, collapse, select].filter((column): column is GridColumnWithId<T> => !!column);
}

/** Width of the drag handle. Header and non-draggable rows reserve this so chevrons and labels stay aligned. */
export const dragHandlePx = 18;
/** Drag handle plus the 8px gap before the next item. */
const dragControlPx = dragHandlePx + 8;
/** Width of the collapse button. A row without a chevron reserves this so the checkbox stays in column. */
export const collapseTogglePx = 28;
/** Collapse toggle plus the 8px gap before the next item. */
const collapseControlPx = collapseTogglePx + 8;
/** Select checkbox (16px) plus the 8px gap before the label. */
const selectControlPx = 24;
/** Extra width so the drag handle, chevron, and checkbox don't eat the label. */
export function firstContentControlPx(columns: readonly { id?: string }[]): number {
  return columns.reduce((width, column) => {
    if (column.id === beamDragHandleColumnId) return width + dragControlPx;
    if (column.id === beamCollapseColumnId) return width + collapseControlPx;
    if (column.id === beamSelectColumnId) return width + selectControlPx;
    return width;
  }, 0);
}

/**
 * Drops row control columns (drag handle, select, collapse) from the laid-out columns.
 * If one of them was sticky, pin the first content column instead (unless that column is already sticky).
 */
export function toLayoutColumns<T extends Kinded>(columns: readonly GridColumnWithId<T>[]): GridColumnWithId<T>[] {
  const controlSticky = columns.find((column) => isRowControlColumn(column) && column.sticky)?.sticky;
  const layout = columns.filter((column) => !isRowControlColumn(column));
  if (!controlSticky) return layout;

  const index = layout.findIndex((column) => isContentColumn(column));
  if (index < 0 || layout[index].sticky) return layout;

  const next = layout.slice();
  next[index] = { ...layout[index], sticky: controlSticky };
  return next;
}

/** Empty fixed-width column inset for document-scroll table layouts. */
function layoutGutterColumn<T extends Kinded>(
  side: "left" | "right",
  sticky: "left" | "right" | undefined,
  gutterPx: number,
): GridColumn<T> {
  const id = side === "left" ? layoutGutterLeftColumnId : layoutGutterRightColumnId;
  const base = {
    ...nonKindDefaults(),
    id,
    clientSideSort: false,
    w: `${gutterPx}px`,
    wrapAction: false,
    isLayoutGutter: true,
    canHide: false,
    expandableHeader: emptyCell,
    groupHeader: emptyCell,
    totals: emptyCell,
    ...(sticky ? { sticky } : {}),
  };
  return newMethodMissingProxy(base, () => () => emptyCell) as GridColumn<T>;
}

/** Prepends and appends layout gutter columns so the table aligns with its host inset. */
export function withColumnGutters<T extends Kinded>(
  columns: GridColumn<T>[],
  gutterPx: number = pageContentGutterPx,
): GridColumn<T>[] {
  const stickyLeft = columns.some((c) => c.sticky === "left");
  const stickyRight = columns.some((c) => c.sticky === "right");
  return [
    layoutGutterColumn("left", stickyLeft ? "left" : undefined, gutterPx),
    ...columns,
    layoutGutterColumn("right", stickyRight ? "right" : undefined, gutterPx),
  ];
}

// Keep keys like `w` and `mw` from hitting the method missing proxy
function nonKindDefaults() {
  return Object.fromEntries(nonKindGridColumnKeys.map((key) => [key, undefined]));
}

/** Start of the `fr` calc() fallback used until the probe measures the table. */
const unmeasuredFrBasis = "(100% - ";

/**
 * Whether a column size is still the `fr` calc() fallback. Its `100%` is the row in a cell's `width`, but the
 * scroll container in a sticky cell's `left`/`right`, so offsets built from it drift when the two differ.
 */
export function isUnmeasuredFrSize(size: string): boolean {
  return size.includes(unmeasuredFrBasis);
}

export function parseWidthToPx(widthStr: string | undefined, tableWidth: number | undefined): number | null {
  if (!widthStr) return null;

  if (widthStr.endsWith("px")) {
    const parsed = parseFloat(widthStr.replace("px", ""));
    return isNaN(parsed) ? null : parsed;
  }

  if (widthStr.endsWith("%") && tableWidth !== undefined) {
    const percent = parseFloat(widthStr.replace("%", ""));
    if (isNaN(percent)) return null;
    return Math.round((percent / 100) * tableWidth);
  }

  // For calc() or other complex expressions, return null
  // These should never happen since we've run calcColumnSizes already resolved to px
  // by the time resizing happens
  return null;
}

/** Sum resolved column sizes in px; returns null when any size is still a calc() expression. */
export function sumColumnSizesPx(columnSizes: string[], tableWidth: number | undefined): number | null {
  if (tableWidth === undefined) return null;

  let sum = 0;
  for (const size of columnSizes) {
    const px = parseWidthToPx(size, tableWidth);
    if (px === null) return null;
    sum += px;
  }

  return sum;
}

/** Split resolved column sizes into fixed px vs row-relative % portions. */
function sumColumnSizeParts(columnSizes: string[]): { pxSum: number; percentSum: number; hasCalc: boolean } {
  let pxSum = 0;
  let percentSum = 0;
  let hasCalc = false;

  for (const size of columnSizes) {
    if (size.endsWith("px")) {
      pxSum += parseFloat(size.replace("px", ""));
    } else if (size.endsWith("%")) {
      percentSum += parseFloat(size.replace("%", ""));
    } else {
      hasCalc = true;
    }
  }

  return { pxSum, percentSum, hasCalc };
}

/** Table content width from column defs; may exceed the probe when %/mw columns require it. */
export function resolveTableContentWidth(
  tableWidth: number | undefined,
  columnSizes: string[],
  minWidthPx: number = 0,
): number | undefined {
  if (tableWidth === undefined) return undefined;

  const { pxSum, percentSum, hasCalc } = sumColumnSizeParts(columnSizes);

  // fixedPx + (percent/100) * rowWidth = rowWidth  →  rowWidth = fixedPx / (1 - percent/100)
  if (!hasCalc && percentSum > 0 && percentSum < 100) {
    const selfConsistent = pxSum / (1 - percentSum / 100);
    return Math.max(tableWidth, minWidthPx, Math.ceil(selfConsistent));
  }

  const sum = sumColumnSizesPx(columnSizes, tableWidth);
  if (sum === null) return undefined;

  // Use the column sum, not max(probe, sum) — flooring at the probe when columns are narrower
  // forces a wider table shell than the row (e.g. ~12px spurious document scroll).
  return Math.max(minWidthPx, sum);
}

/**
 * Calculates column widths using a flexible `calc()` definition that allows for consistent column alignment without the use of `<table />`, CSS Grid, etc layouts.
 * Enforces only fixed-sized units (% and px)
 */
export function calcColumnSizes<R extends Kinded>(
  columns: GridColumnWithId<R>[],
  tableWidth: number | undefined,
  tableMinWidthPx: number = 0,
  expandedColumnIds: string[],
  resizedWidths?: ResizedWidths,
  /** Width of the in-cell row controls (drag handle, collapse toggle, select checkbox), unless that column was resized. */
  controlPx: number = 0,
): string[] {
  // For both default columns (1fr) as well as `w: 4fr` columns, we translate the width into an expression that looks like:
  // calc((100% - allOtherPercent - allOtherPx) * ((myFr / totalFr))`
  //
  // Which looks _a lot_ like how `fr` units just work out-of-the-box.
  //
  // Unfortunately, something about having our header & body rows in separate divs (which is controlled
  // by react-virtuoso), even if they have the same width, for some reason `fr` units between the two
  // will resolve every slightly differently, where as this approach they will match exactly.
  const firstContentIndex = columns.findIndex((column) => isContentColumn(column));
  const firstContentId = firstContentIndex >= 0 ? columns[firstContentIndex].id : undefined;
  // A resized width is the whole cell, controls included, so don't add the control width again.
  const controlBonus = firstContentId !== undefined && resizedWidths?.[firstContentId] === undefined ? controlPx : 0;
  const { claimedPercentages, claimedPixels, totalFr } = columns.reduce(
    (acc, { id, w: _w, expandedWidth }) => {
      // Use resized width if available, otherwise use expanded width or original width
      const resizedWidth = resizedWidths?.[id];
      const w =
        resizedWidth !== undefined
          ? `${resizedWidth}px`
          : expandedColumnIds.includes(id) && expandedWidth !== undefined
            ? expandedWidth
            : _w;

      if (typeof w === "undefined") {
        return { ...acc, totalFr: acc.totalFr + 1 };
      } else if (typeof w === "number") {
        return { ...acc, totalFr: acc.totalFr + w };
      } else if (w.endsWith("fr")) {
        return { ...acc, totalFr: acc.totalFr + Number(w.replace("fr", "")) };
      } else if (w.endsWith("px")) {
        return { ...acc, claimedPixels: acc.claimedPixels + Number(w.replace("px", "")) };
      } else if (w.endsWith("%")) {
        return { ...acc, claimedPercentages: acc.claimedPercentages + Number(w.replace("%", "")) };
      } else {
        throw new Error("Beam Table column width definition only supports px, percentage, or fr units");
      }
    },
    // Count the control width in the claimed pixels so fr columns shrink, then add it onto the first content column once sizes are resolved.
    { claimedPercentages: 0, claimedPixels: controlBonus, totalFr: 0 },
  );

  // In the event a column defines a fractional unit (fr) as the `w` value and a `mw` value in pixels,
  // it is possible that the min-width value will kick in and throw off our claimedPixel and totalFr calculations.
  // Once a `tableWidth` is defined, then we can adjust the claimedPixels and totalFr based on minWidth being present for any columns
  let adjustedClaimedPixels = claimedPixels;
  let adjustedTotalFr = totalFr;
  if (tableWidth) {
    columns.forEach(({ w, mw }) => {
      const frUnit = parseFr(w);
      if (mw === undefined || frUnit === undefined) return;

      const mwPx = Number(mw.replace("px", ""));
      const calcedWidth =
        (tableWidth - (claimedPercentages / 100) * tableWidth - adjustedClaimedPixels) * (frUnit / adjustedTotalFr);
      // If the calculated width is less than the minWidth, then this column will be sized via pixels instead of `fr` units.
      if (calcedWidth < mwPx) {
        // Adjust the claimedPixels and totalFr accordingly
        adjustedClaimedPixels += mwPx;
        adjustedTotalFr -= frUnit;
      }
    });
  }

  // This is our "fake but for some reason it lines up better" fr calc
  function fr(myFr: number, mw: number): string {
    // If the tableWidth, then return a pixel value
    if (tableWidth) {
      const widthBasis = Math.max(tableWidth, tableMinWidthPx);
      const calcedWidth =
        (widthBasis - (claimedPercentages / 100) * widthBasis - adjustedClaimedPixels) * (myFr / adjustedTotalFr);

      return `${Math.max(calcedWidth, mw)}px`;
    }
    // Otherwise return the `calc()` value
    return `(${unmeasuredFrBasis}${claimedPercentages}% - ${claimedPixels}px) * (${myFr} / ${totalFr}))`;
  }

  const sizes = columns.map(({ id, expandedWidth, w: _w, mw: _mw }) => {
    // Ensure `mw` is a pixel value if defined
    if (_mw !== undefined && !_mw.endsWith("px")) {
      throw new Error("Beam Table column minWidth definition only supports pixel units");
    }
    const mw = _mw ? Number(_mw.replace("px", "")) : 0;
    // Use resized width if available, otherwise use expanded width or original width
    const resizedWidth = resizedWidths?.[id];
    const w =
      resizedWidth !== undefined
        ? `${resizedWidth}px`
        : expandedColumnIds.includes(id) && expandedWidth !== undefined
          ? expandedWidth
          : _w;

    if (typeof w === "undefined") {
      return fr(1, mw);
    } else if (typeof w === "string") {
      if (w.endsWith("%") || w.endsWith("px")) {
        return w;
      } else if (w.endsWith("fr")) {
        return fr(Number(w.replace("fr", "")), mw);
      } else {
        throw new Error("Beam Table column width definition only supports px, percentage, or fr units");
      }
    } else {
      return fr(w, mw);
    }
  });

  if (controlBonus > 0 && firstContentIndex >= 0) {
    sizes[firstContentIndex] = withControlWidth(sizes[firstContentIndex], controlBonus);
  }

  return sizes;
}

/** Adds the row control width onto a resolved column size. */
function withControlWidth(size: string, controlPx: number): string {
  if (size.endsWith("px")) {
    return `${parseFloat(size) + controlPx}px`;
  }
  return `calc(${size} + ${controlPx}px)`;
}

export type ColumnLayoutResult = {
  columnSizes: string[];
  /** Row width required by column defs; equals probe width when no expansion (or legacy path). */
  contentWidth: number | undefined;
};

/** Size columns for a measured width. When allowed, columns may be wider than that measurement. */
export function calcColumnLayout<R extends Kinded>(
  columns: GridColumnWithId<R>[],
  probeWidth: number | undefined,
  tableMinWidthPx: number = 0,
  expandedColumnIds: string[],
  resizedWidths: ResizedWidths | undefined,
  columnsMayExceedMeasure: boolean,
  controlPx: number = 0,
): ColumnLayoutResult {
  if (probeWidth === undefined) {
    return {
      columnSizes: calcColumnSizes(columns, undefined, tableMinWidthPx, expandedColumnIds, resizedWidths, controlPx),
      contentWidth: undefined,
    };
  }

  if (!columnsMayExceedMeasure) {
    return {
      columnSizes: calcColumnSizes(columns, probeWidth, tableMinWidthPx, expandedColumnIds, resizedWidths, controlPx),
      contentWidth: probeWidth,
    };
  }

  // Pass 1: size columns assuming the row width equals the measured container (probe).
  let columnSizes = calcColumnSizes(columns, probeWidth, tableMinWidthPx, expandedColumnIds, resizedWidths, controlPx);

  // Literal % columns and mw floors can require a row wider than the probe.
  const contentWidth = resolveTableContentWidth(probeWidth, columnSizes, tableMinWidthPx) ?? probeWidth;

  // Re-run fr→px at the content width when expansion is meaningful; literal % columns stay as-is.
  // Skip re-run when expansion is ≤1px (rounding noise from % resolution at the probe).
  if (contentWidth > probeWidth + 1) {
    columnSizes = calcColumnSizes(columns, contentWidth, tableMinWidthPx, expandedColumnIds, resizedWidths, controlPx);
  }

  return { columnSizes, contentWidth };
}

/** Assign column ids if missing. */
export function assignDefaultColumnIds<T extends Kinded>(columns: GridColumn<T>[]): GridColumnWithId<T>[] {
  return columns.map((c, idx) => {
    const { expandColumns } = c;
    // If `expandColumns` is a function, we don't instrument it atm.
    const expandColumnsWithId = isFunction(expandColumns)
      ? expandColumns
      : expandColumns?.map((ec, ecIdx) => ({
          ...ec,
          ...withDefaultName(ec),
          id: ec.id ?? `${generateColumnId(idx)}_${ecIdx}`,
          // Defining this as undefined to make TS happy for now.
          // If we do not explicitly set to `undefined`, TS thinks `expandColumns` could still be of type GridColumn<T> (not WithId).
          // We only support a single level of expanding columns, so this is safe to do.
          expandColumns: undefined,
        }));
    // We use `Object.assign` instead of spreading the `c` property to maintain
    // the proxy objects if the user used selectColumn/collapseColumn, which have
    // method-missing hooks that render empty cells for any non-header rows.
    return Object.assign(c, {
      id: c.id ?? generateColumnId(idx),
      expandColumns: expandColumnsWithId,
      ...withDefaultName(c),
    });
  });
}

export const generateColumnId = (columnIndex: number) => `beamColumn_${columnIndex}`;

const dragHandleDefs = new WeakMap<object, DragHandleColumnDef<any> | undefined>();

/** Whether `row` is draggable according to the table's `dragHandleColumn`. Reserved kinds are never draggable. */
export function isRowDraggable<T extends Kinded>(
  column: GridColumn<T>,
  row: GridDataRow<T>,
  api: GridTableApi<T>,
): boolean {
  if (reservedRowKinds.includes(row.kind)) return false;
  const def = dragHandleDefs.get(column);
  const rule = def?.[row.kind as T["kind"]];
  if (rule === undefined) return true;
  return typeof rule === "function" ? Boolean(rule(row.data as any, { row: row as any, api })) : rule;
}

/**
 * Adds a drag handle to the front of the first content cell so rows can be reordered.
 *
 * Every non-reserved row kind is draggable by default; pass `false` or `(data, { row, api }) => boolean` for any
 * kind that should opt out. This column isn't laid out — the handle renders inline like `collapseColumn` and `selectColumn`.
 */
export function dragHandleColumn<T extends Kinded>(def?: DragHandleColumnDef<T>): GridColumn<T> {
  const base = {
    ...nonKindDefaults(),
    id: beamDragHandleColumnId,
    clientSideSort: false,
    align: "center",
    wrapAction: false,
    isAction: true,
    canHide: false,
    sticky: def?.sticky,
    header: emptyCell,
    expandableHeader: emptyCell,
    groupHeader: emptyCell,
    totals: emptyCell,
  };

  const col = newMethodMissingProxy(base, () => {
    return (_data: any, { row, api }: { row: GridDataRow<T>; api: GridTableApi<T> }) => {
      if (!isRowDraggable(col, row, api)) return emptyCell;
      return { content: <RowDragHandle rowId={row.id} /> };
    };
  }) as GridColumn<T>;
  dragHandleDefs.set(col, def);
  return col;
}

function parseFr(w: string | number | undefined): number | undefined {
  return typeof w === "number"
    ? w
    : typeof w === "undefined"
      ? 1
      : typeof w === "string" && w.endsWith("fr")
        ? Number(w.replace("fr", ""))
        : undefined;
}
