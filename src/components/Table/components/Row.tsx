import { observer } from "mobx-react";
import React, { type ReactElement, type ReactNode, useContext, useMemo } from "react";
import { type GridCellContent, renderCellElement, withRowControls } from "src/components/Table/components/cell";
import { showsCollapseToggle } from "src/components/Table/components/CollapseToggle";
import { ColumnResizeHandle } from "src/components/Table/components/ColumnResizeHandle";
import type { GridRowCompanion } from "src/components/Table/components/CompanionRow";
import { KeptGroupRow } from "src/components/Table/components/KeptGroupRow";
import type { ResizedWidths } from "src/components/Table/hooks/useColumnResizing";
import { DropPlaceholder } from "src/components/Table/rowDrag/DropPlaceholder";
import { RowDragHandle } from "src/components/Table/rowDrag/RowDragHandle";
import { rowDragCss, type RowDragState } from "src/components/Table/rowDrag/RowDragState";
import {
  type GridStyle,
  hierarchyFirstContentCss,
  hierarchyRowActionsCellCss,
  type RowStyles,
  tableRowPrintBreakCss,
} from "src/components/Table/TableStyles";
import type {
  DiscriminateUnion,
  FixedSort,
  GridChangeState,
  GridColumnWithId,
  IfAny,
  Kinded,
  MaybeFn,
  RenderAs,
} from "src/components/Table/types";
import { cellChangeState, cellCss, type RowDetailsForCellCss } from "src/components/Table/utils/cellCss";
import {
  beamCollapseColumnId,
  collapseTogglePx,
  dragHandlePx,
  isContentColumn,
  parseWidthToPx,
} from "src/components/Table/utils/columns";
import { getRowCellLayout, type ResolvedCell } from "src/components/Table/utils/rowCellLayout";
import type { RowState } from "src/components/Table/utils/RowState";
import { type TableState, TableStateContext } from "src/components/Table/utils/TableState";
import {
  applyRowFn,
  emptyCell,
  EXPANDABLE_HEADER,
  getAlignment,
  GROUP_HEADER,
  HEADER,
  isGridCellContent,
  KEPT_GROUP,
  reservedRowKinds,
  toContent,
  TOTALS,
} from "src/components/Table/utils/utils";
import { Css, maybeCssVar, Palette, type Properties, Tokens } from "src/Css";
import type { AnyObject } from "src/types";
import { isDefined, isFunction } from "src/utils/helpers";

type RowProps<R extends Kinded> = {
  as: RenderAs;
  rs: RowState<R>;
  style: GridStyle;
  rowStyles: RowStyles<R> | undefined;
  columnSizes: string[];
  getCount: (id: string) => object;
  cellHighlight: boolean;
  omitRowHover: boolean;
  hasExpandableHeader: boolean;
  hasGroupHeader: boolean;
  isFirstHeadRow: boolean;
  isFirstBodyRow: boolean;
  isLastBodyRow: boolean;
  /** When true, a trailing companion sits under this row — suppress the bottom separator. */
  hasTrailingCompanion?: boolean;
  /* column resizers */
  resizedWidths: ResizedWidths;
  setResizedWidth: (columnId: string, width: number, columnIndex: number) => void;
  disableColumnResizing: boolean;
  calculatePreviewWidth: (columnId: string, newWidth: number, columnIndex: number) => number;
  /** Column ids that take `columnStriping`. Stable until the visible columns change. */
  stripedColumnIds?: ReadonlySet<string>;
  /** Whether this row can be dragged (from `dragAndDrop.canDrag` and parent `canDropInto`). Passed as a boolean so rows re-render only when it flips. */
  isDraggable: boolean;
};

function maybeApplyFunction<T>(
  row: T,
  maybeFn: Properties | ((row: T) => Properties) | undefined,
): Properties | undefined {
  return typeof maybeFn === "function" ? maybeFn(row) : maybeFn;
}

// We extract Row to its own mini-component primarily so we can React.memo'ize it.
function RowImpl<R extends Kinded, S>(props: RowProps<R>): ReactElement {
  const {
    as,
    rs,
    style,
    rowStyles,
    columnSizes,
    getCount,
    cellHighlight,
    omitRowHover,
    hasExpandableHeader,
    hasGroupHeader,
    isFirstHeadRow,
    isFirstBodyRow,
    isLastBodyRow,
    hasTrailingCompanion = false,
    resizedWidths,
    setResizedWidth,
    disableColumnResizing = true,
    calculatePreviewWidth,
    stripedColumnIds,
    isDraggable,
    ...others
  } = props;

  const { tableState, rowDrag } = useContext(TableStateContext);
  // We're wrapped in observer, so can access these without useComputeds
  const columns = tableState.layoutColumns;
  const controlColumns = tableState.controlColumns;
  const { row, api: rowApi, isActive, isLastKeptRow, level, aiMode, change } = rs;
  // Without `dragAndDrop`, `rowDrag` is undefined so there are no mark reads and no element refs registered.
  const dragMark = rowDrag?.marks.get(row.id);
  const registerRowElement = useMemo(() => rowDrag?.elementRef(row.id), [rowDrag, row.id]);
  // Children hoisted with a pinned parent sit in the pinned section too, so they look pinned
  const { showsPinned } = rs;

  // We treat the "header" and "totals" kind as special for "good defaults" styling
  const isHeader = row.kind === HEADER;
  const isTotals = row.kind === TOTALS;
  const isExpandableHeader = row.kind === EXPANDABLE_HEADER;
  const isGroupHeader = row.kind === GROUP_HEADER;
  const isKeptGroupRow = row.kind === KEPT_GROUP;
  const isBodyRow = !isHeader && !isTotals && !isExpandableHeader && !isGroupHeader;
  // The top head row owns the outer border and corner radius.
  const isFirstHeadCellRow =
    isGroupHeader ||
    (isExpandableHeader && !hasGroupHeader) ||
    (!hasGroupHeader && !hasExpandableHeader && (isHeader || isTotals));
  const rowStyle = rowStyles?.[row.kind as R["kind"]];
  const RowTag = as === "table" ? "tr" : "div";
  const sortOn = tableState.sortConfig?.on;

  // Hover fill matches cursorPointer: only rows with a row-level action.
  // Also applied on RowGroup for shared parent+companion hover; kept here too because
  // `as="table"` pinned rows render inside `<thead>` where RowGroup is a Fragment
  // (no `<tbody>` wrapper), so the group cannot own the hover class.
  const { hasRowAction } = rs;
  const showRowHoverColor = hasRowAction && !omitRowHover && style.rowHoverColor !== "none";

  const rowStyleCellCss = maybeApplyFunction(row as any, rowStyle?.cellCss);
  const levelStyle = style.levels && (typeof style.levels === "function" ? style.levels(level) : style.levels[level]);
  const levelIndent = levelStyle?.rowIndent;
  // True for the whole table once we have a collapse column. Leaves don't render a chevron, but they still need the indent.
  const hasCollapseColumn = controlColumns.some((column) => column.id === beamCollapseColumnId);

  // Narrow away `"none"` so the CSS var value is a plain color string (no cast needed).
  // Token names (`--b-*`) need `var(...)` when assigned to `--beam-row-hover-bg`.
  const rowHoverBg: string = maybeCssVar(
    aiMode && !reservedRowKinds.includes(row.kind)
      ? Palette.Purple100
      : style.rowHoverColor !== undefined && style.rowHoverColor !== "none"
        ? style.rowHoverColor
        : Tokens.SurfaceHover,
  );

  const rowCss = {
    ...(!reservedRowKinds.includes(row.kind) && style.nonHeaderRowCss),
    ...(isFirstBodyRow && style.firstBodyRowCss),
    ...(isFirstHeadRow && style.firstRowCss),
    ...(as === "table" && tableRowPrintBreakCss),
    ...(levelIndent && Css.mlPx(levelIndent).$),
    // For virtual tables use `display: flex` to keep all cells on the same row.
    ...(as === "table" ? {} : Css.relative.df.fg1.fs1.$),
    ...(isLastBodyRow && style.lastRowCss),
    // Apply `cursorPointer` to the row if it has a link or `onClick` value.
    ...(hasRowAction && Css.onHover.cursorPointer.$),
    ...maybeApplyFunction(row as any, rowStyle?.rowCss),
    // Row hover paints cells via Row.css.ts (`.beam-row-hover:hover > *`); set the var via Css.style
    // (React CSSProperties rejects custom props without a cast).
    ...(showRowHoverColor && Css.style({ [rowHoverBgVar]: rowHoverBg }).$),
    ...rowDragCss(dragMark, as),
    // keptLastRowCss is now applied per-cell in cellCss below
  };

  const rowDetailsForCellCss: RowDetailsForCellCss = {
    as,
    style,
    columns,
    isHeader,
    isTotals,
    isExpandableHeader,
    isGroupHeader,
    isBodyRow,
    isFirstHeadCellRow,
    isLastBodyRow,
    hasTrailingCompanion,
    hasExpandableHeader,
    stripedColumnIds,
    levelCellCss: isBodyRow ? levelStyle?.cellCss : undefined,
    firstContentColumnCss: isHeader
      ? undefined
      : {
          ...levelStyle?.firstContentColumn,
          // Hierarchy padding replaces the table's first-column padding when there's a collapse column. Cards indent
          // the whole row, so they don't also pad the cell.
          ...(isBodyRow &&
            hierarchyFirstContentCss({
              level,
              skipIndent: levelIndent !== undefined || !hasCollapseColumn,
              hasChildren: !!row.children?.length,
              topLevelHasChildren: tableState.topLevelHasChildren,
            })),
        },
    firstContentColumnIndent: isHeader ? undefined : levelIndent,
    // Row action buttons are 28px, so pad them to center on the first line of text. Header and totals cells would
    // grow, and fixed rows already center the buttons.
    rowActionsCellCss:
      isBodyRow && style.presentationSettings?.wrap
        ? hierarchyRowActionsCellCss({ level, topLevelHasChildren: tableState.topLevelHasChildren })
        : undefined,
    rowStyleCellCss,
    isActive,
    isLastKeptRow,
    showsPinned,
    aiWash: !!aiMode && !reservedRowKinds.includes(row.kind),
    change: reservedRowKinds.includes(row.kind) ? undefined : change,
  };

  const rowCellRenderProps: RowCellRenderProps<R> = {
    as,
    rs,
    style,
    cellHighlight,
    columnSizes,
    resizedWidths,
    setResizedWidth,
    disableColumnResizing,
    calculatePreviewWidth,
    tableState,
    rowDrag,
    isDraggable,
    isHeader,
    isTotals,
    isExpandableHeader,
    isGroupHeader,
    rowDetailsForCellCss,
  };

  const rowElement = (
    <RowTag
      css={rowCss}
      {...others}
      ref={registerRowElement}
      data-gridrow
      data-row-id={row.id}
      {...getCount(row.id)}
      className={`${BorderHoverParent}${showRowHoverColor ? ` ${RowHoverClass}` : ""}`}
    >
      {isKeptGroupRow ? (
        <KeptGroupRow
          as={as}
          style={style}
          columnSizes={columnSizes}
          row={row}
          colSpan={columns.length}
          isLastBodyRow={isLastBodyRow}
        />
      ) : (
        getRowCellLayout({
          columns,
          columnSizes,
          row,
          rowApi,
          level,
          tableState,
          isHeader,
          isTotals,
          isExpandableHeader,
          isGroupHeader,
          hasExpandableHeader,
          sortOn,
        })
          // A column renders nothing when it's hidden by an expanded column, or covered by an earlier cell's colspan.
          .map((cell) => (isDefined(cell) ? renderCell(rowCellRenderProps, cell) : null))
      )}
    </RowTag>
  );

  const gap = dragMark?.gap;
  return (
    <>
      {gap?.edge === "above" && <DropPlaceholder as={as} colSpan={columns.length} height={gap.height} />}
      {rowElement}
      {gap?.edge === "below" && <DropPlaceholder as={as} colSpan={columns.length} height={gap.height} />}
    </>
  );
}

/** What `renderCell` needs from its row, built once per row. */
type RowCellRenderProps<R extends Kinded> = Pick<
  RowProps<R>,
  | "as"
  | "rs"
  | "style"
  | "cellHighlight"
  | "columnSizes"
  | "resizedWidths"
  | "setResizedWidth"
  | "disableColumnResizing"
  | "calculatePreviewWidth"
> & {
  tableState: TableState<R>;
  rowDrag: RowDragState<R> | undefined;
  isDraggable: boolean;
  isHeader: boolean;
  isTotals: boolean;
  isExpandableHeader: boolean;
  isGroupHeader: boolean;
  rowDetailsForCellCss: RowDetailsForCellCss;
};

function renderCell<R extends Kinded>(props: RowCellRenderProps<R>, cell: ResolvedCell<R>): ReactNode {
  const {
    as,
    rs,
    style,
    cellHighlight,
    disableColumnResizing,
    tableState,
    rowDrag,
    isDraggable,
    rowDetailsForCellCss,
  } = props;
  const { isHeader, isTotals, isExpandableHeader, isGroupHeader } = props;
  const { row, api: rowApi, level, isKept: isKeptRow, link: rowLink, hasOnClickFn } = rs;
  const { api, controlColumns, layoutColumns: columns } = tableState;
  const sortOn = tableState.sortConfig?.on;
  const { column, columnIndex, maybeContent, isExpanded, colspan: currentColspan, isFirstContentColumn } = cell;
  const { minStickyLeftOffset } = cell;
  const maybeSticky = cell.sticky?.side;

  // A cell opts out of the row's `onClick` with its own `wrapAction`, and a cell `onClick` always does, so links don't nest.
  const cellOptsOutRowAction =
    isGridCellContent(maybeContent) && (maybeContent.wrapAction === false || !!maybeContent.onClick);
  const wrapAction = column.wrapAction !== false && !cellOptsOutRowAction;

  const canSortColumn =
    (sortOn === "client" && column.clientSideSort !== false) || (sortOn === "server" && !!column.serverSideSortKey);
  const alignment = isGroupHeader ? "center" : getAlignment(column, maybeContent);
  const isExpandable =
    isFunction(column.expandColumns) ||
    (column.expandColumns && column.expandColumns.length > 0) ||
    column.expandedWidth !== undefined;

  const content = toContent(
    maybeContent,
    isHeader,
    canSortColumn,
    sortOn === "client",
    style,
    as,
    alignment,
    column,
    isExpandableHeader,
    isGroupHeader,
    isExpandable,
    minStickyLeftOffset,
  );

  const dragControlNode =
    isFirstContentColumn && rowDrag
      ? isDraggable
        ? [
            <span
              key="beamDragHandle"
              // One line tall, so the control centers on the first line when the label wraps.
              css={Css.fs0.df.aic.h("1lh").mh0.$}
              onClick={(event) => event.stopPropagation()}
            >
              <RowDragHandle rowId={row.id} />
            </span>,
          ]
        : isTotals || isExpandableHeader || isGroupHeader
          ? []
          : // Reserve the handle's width on header and non-draggable rows so chevrons and labels stay aligned.
            [<span key="beamDragHandle" aria-hidden css={Css.fs0.df.aic.h("1lh").mh0.wPx(dragHandlePx).$} />]
      : [];

  const controlNodes = [
    ...dragControlNode,
    ...(isFirstContentColumn && controlColumns.length > 0
      ? controlColumns.flatMap((controlColumn) => {
          const maybeControl = applyRowFn(controlColumn, row, rowApi, level, isExpanded);
          if (isEmptyContent(maybeControl)) return [];
          // A row with no children doesn't get a chevron, but we still hold its width so the checkbox lines up.
          if (controlColumn.id === beamCollapseColumnId && !showsCollapseToggle(row, isKeptRow)) {
            return [
              <span key={controlColumn.id} aria-hidden css={Css.fs0.df.aic.h("1lh").mh0.wPx(collapseTogglePx).$} />,
            ];
          }
          return [
            <span
              key={controlColumn.id}
              // One line tall, so the control centers on the first line when the label wraps.
              css={Css.fs0.df.aic.h("1lh").mh0.$}
              onClick={(event) => event.stopPropagation()}
            >
              {toContent(
                maybeControl,
                isHeader,
                false,
                false,
                style,
                as,
                "left",
                controlColumn,
                isExpandableHeader,
                isGroupHeader,
                false,
                minStickyLeftOffset,
              )}
            </span>,
          ];
        })
      : []),
  ];
  // Keep row controls (drag handle, collapse toggle, checkbox) outside a row link so they do not navigate.
  const contentRowLink = controlNodes.length > 0 && wrapAction ? rowLink : undefined;
  const renderedContent = withRowControls(content, controlNodes, alignment, contentRowLink);

  const cellId = `${row.kind}_${row.id}_${column.id}`;
  const applyCellHighlight = cellHighlight && !!column.id && !isHeader && !isTotals && !isGroupHeader;
  const isCellActive = tableState.activeCellId === cellId;

  const cellOnClick = applyCellHighlight ? () => api.setActiveCellId(cellId) : undefined;
  // The row action applies unless the cell opts out, or the label inside the cell is already the link.
  const rowAction = wrapAction && !contentRowLink;

  // Resizable header cells get a drag handle on their right border (except the last column, actions, and gutters).
  const resizeHandle =
    !disableColumnResizing &&
    isHeader &&
    columnIndex < columns.length - 1 &&
    currentColspan === 1 &&
    isContentColumn(column)
      ? renderResizeHandle(props, column, columnIndex)
      : undefined;

  const css = cellCss(rowDetailsForCellCss, cell, { alignment, isHighlighted: applyCellHighlight && isCellActive });

  return renderCellElement({
    key: columnIndex,
    as,
    head: isHeader || isTotals || isExpandableHeader || isGroupHeader,
    colSpan: currentColspan,
    // The handle is absolutely positioned, so the cell needs a positioning context. Sticky cells already have one.
    css: resizeHandle && !maybeSticky ? { ...css, ...Css.relative.$ } : css,
    content: resizeHandle ? (
      <>
        {renderedContent}
        {resizeHandle}
      </>
    ) : (
      renderedContent
    ),
    link: rowAction ? rowLink : undefined,
    onRowClick: rowAction && hasOnClickFn ? () => rs.callOnClick() : undefined,
    onClick: cellOnClick,
    change: cellChangeState(rowDetailsForCellCss, cell),
  });
}

function renderResizeHandle<R extends Kinded>(
  props: RowCellRenderProps<R>,
  column: GridColumnWithId<R>,
  columnIndex: number,
): ReactNode {
  const { columnSizes, resizedWidths, setResizedWidth, calculatePreviewWidth } = props;
  const minWidthPx = column.mw ? parseInt(column.mw.replace("px", ""), 10) : 100;
  // Columns are locked to pixel widths on first resize, so this only falls back on the first render of
  // percentage/calc() columns.
  const currentWidthPx =
    parseWidthToPx(columnSizes[columnIndex], undefined) ?? resizedWidths?.[column.id] ?? minWidthPx;
  return (
    <ColumnResizeHandle
      columnId={column.id}
      columnIndex={columnIndex}
      currentWidth={currentWidthPx}
      minWidth={minWidthPx}
      onResize={(colId, width) => setResizedWidth?.(colId, width, columnIndex)}
      calculatePreviewWidth={calculatePreviewWidth}
    />
  );
}

/**
 * Memoizes rows so that re-rendering the table doesn't re-render every single row.
 *
 * We used to have a custom `propsAreEqual` method that would only compare `props.rows`
 * on the `data` attribute, b/c our `createRows` methods do not create stable row identities;
 * i.e. if one row changes, they all change.
 *
 * However, now RowState.row synthesizes a `row` that only reactively changes when
 * that row's `data` explicitly changes, so we no longer need a custom `propsAreEqual` here.
 */
// Declared as a const + `as typeof RowImpl` to work with generics, see https://github.com/DefinitelyTyped/DefinitelyTyped/issues/37087#issuecomment-656596623
export const Row = observer(RowImpl) as typeof RowImpl;

/** A specific kind of row, including the GridDataRow props. */
export type GridRowKind<R extends Kinded, P extends R["kind"]> = DiscriminateUnion<R, "kind", P> & {
  id: string;
  children: GridDataRow<R>[];
  selectable?: false;
  disableSelection?: boolean;
};

/**
 * The data for any row in the table, marked by `kind` so that each column knows how to render it.
 *
 * Each `kind` should contain very little presentation logic, i.e. mostly just off-the-wire data from
 * a GraphQL query.
 *
 * The presentation concerns instead mainly live in each GridColumn definition, which will format/render
 * each kind's data for that specific row+column (i.e. cell) combination.
 */
export type GridDataRow<R extends Kinded> = {
  kind: R["kind"];
  /** Combined with the `kind` to determine a table wide React key. */
  id: string;
  /** A list of parent/grand-parent ids for collapsing parent/child rows. */
  children?: GridDataRow<R>[];
  /**
   * Forces this row to sort to the first/last of its parent's children.
   *
   * By default, fixed-sorted rows are always shown/not filtered out; providing the
   * `filter: true` property allows them to be hidden while filtering. This is the
   * in-group ordering override, distinct from the runtime sticky "pin to top" feature
   * (`api.pinRow` / `rowActionsColumn`).
   */
  fixedSort?: "first" | "last" | FixedSort;
  data: unknown;
  /** Whether to have the row collapsed (children not visible) on initial load. This will be ignore in subsequent re-renders of the table */
  initCollapsed?: boolean;
  /** Whether to have the row selected on initial load. This will be ignore in subsequent re-renders of the table */
  initSelected?: boolean;
  /** Whether to pin this row to the top on initial load. Ignored on subsequent re-renders (like `initSelected`). */
  initPinned?: boolean;
  /** Whether the row can be selected. A row with `selectable: false` is never selected, and the `initSelected` value is ignored. */
  selectable?: false;
  /** Disables the row's select checkbox and keeps its current selected state, i.e. an `initSelected` row stays checked. */
  disableSelection?: boolean;
  /** Whether this row should infer its selected state based on its children's selected state */
  inferSelectedState?: false;
  /** Total children, e.g. when they load lazily; a checked row counts as this many in `getSelectedLeafRowCount`. */
  childrenCount?: number;
  /** Image src for the row, to be used for card view */
  imgSrc?: string;
  /** Paints the row with `Tokens.AiFieldBg`. Use `() => boolean` to read MobX without rebuilding `rows`. */
  aiMode?: MaybeFn<boolean>;
  /**
   * Shows a draft or version change on every cell of the row, including its companion. A cell's own
   * `GridCellContent.change` wins over it. Use `() => …` to read MobX without rebuilding `rows`.
   */
  change?: MaybeFn<GridChangeState | undefined>;
  /**
   * Full-width content with this row. Use `() => …` to read MobX without rebuilding `rows`; return `undefined` to hide.
   */
  companion?: MaybeFn<GridRowCompanion | null | undefined>;
  /**
   * Makes the row a link when it's a string URL, or calls it when it's a function, like `GridCellContent.onClick`.
   *
   * Clicking a cell with its own `onClick` or `wrapAction: false`, or in a column with `wrapAction: false`, does not
   * fire the row's `onClick`. Throws on header, totals, and other reserved rows.
   *
   * Use `useGridTableApi` for the table's api. An `api: GridTableApi<R>` argument here would stop TypeScript
   * from accepting a `GridDataRow<ChildRow>` in a `GridDataRow<Row>`'s `children`.
   */
  onClick?: string | VoidFunction;
} & IfAny<R, AnyObject, DiscriminateUnion<R, "kind", R["kind"]>>;

// Used by TextFieldBase to set a border when the row is being hovered over
export const BorderHoverParent = "beam-bhp";
export const BorderHoverChild = "beam-bhc";

/** Class paired with `rowHoverBgVar` in Row.css.ts for cell hover fill. */
export const RowHoverClass = "beam-row-hover";
/** CSS custom property for the row hover background color applied to cells. */
export const rowHoverBgVar = "--beam-row-hover-bg";

/** True when a row control renderer is blank (totals, expandable header, group header), so we don't leave a gap. */
function isEmptyContent(maybeContent: React.ReactNode | GridCellContent): boolean {
  if (maybeContent == null || maybeContent === false || maybeContent === "") return true;
  if (maybeContent === emptyCell) return true;
  if (isGridCellContent(maybeContent)) {
    const content = maybeContent.content;
    if (content == null || content === false || content === "") return true;
    if (content === emptyCell.content) return true;
  }
  return false;
}
