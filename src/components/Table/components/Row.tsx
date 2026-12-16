import { observer } from "mobx-react";
import React, { type ReactElement, type ReactNode, useCallback, useContext, useRef } from "react";
import { type GridCellContent, renderCellElement, withRowControls } from "src/components/Table/components/cell";
import { showsCollapseToggle } from "src/components/Table/components/CollapseToggle";
import { ColumnResizeHandle } from "src/components/Table/components/ColumnResizeHandle";
import type { GridRowCompanion } from "src/components/Table/components/CompanionRow";
import { KeptGroupRow } from "src/components/Table/components/KeptGroupRow";
import type { ResizedWidths } from "src/components/Table/hooks/useColumnResizing";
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
  GridColumnWithId,
  IfAny,
  Kinded,
  MaybeFn,
  RenderAs,
} from "src/components/Table/types";
import { cellCss, cellWidth, type RowDetailsForCellCss } from "src/components/Table/utils/cellCss";
import {
  beamCollapseColumnId,
  collapseTogglePx,
  isContentColumn,
  parseWidthToPx,
} from "src/components/Table/utils/columns";
import { getExtraLines, getRowCellLayout, type ResolvedCell } from "src/components/Table/utils/rowCellLayout";
import { DraggedOver, type RowState } from "src/components/Table/utils/RowState";
import { type TableState, TableStateContext } from "src/components/Table/utils/TableState";
import {
  applyRowFn,
  type DragData,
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
import { useDebouncedCallback } from "use-debounce";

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
  /* Drag handlers */
  onDragStart?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDrop?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragEnter?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  // onDrag?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void; // currently unused
  // onDragLeave?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void; // currently unused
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
    onDragStart,
    onDragEnd,
    onDrop,
    onDragEnter,
    onDragOver,
    ...others
  } = props;

  const { tableState } = useContext(TableStateContext);
  // We're wrapped in observer, so can access these without useComputeds
  const columns = tableState.layoutColumns;
  const controlColumns = tableState.controlColumns;
  const { row, api: rowApi, isActive, isLastKeptRow, level, aiMode } = rs;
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

  const containerCss = {
    ...Css.add("transition", "padding 0.25s ease-in-out").$,
    ...(rs.isDraggedOver === DraggedOver.Above && Css.ptPx(25).$),
    ...(rs.isDraggedOver === DraggedOver.Below && Css.pbPx(25).$),
  };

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
    // keptLastRowCss is now applied per-cell in cellCss below
  };

  // used to render the whole row when dragging with the handle
  const ref = useRef<HTMLTableRowElement>(null);

  // debounce drag over callback to avoid excessive re-renders
  const dragOverCallback = useCallback(
    (row: GridDataRow<R>, evt: React.DragEvent<HTMLElement>) => onDragOver?.(row, evt),
    [onDragOver],
  );
  // when the event is not called, we still need to call preventDefault
  const onDragOverDebounced = useDebouncedCallback(dragOverCallback, 100);

  // Combine all our drag stuff into a mini-context/parameter object...
  const dragData: DragData<R> = {
    rowRenderRef: ref,
    onDragStart,
    onDragEnd,
    onDrop,
    onDragEnter,
    onDragOver: onDragOverDebounced,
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
    dragData,
    isHeader,
    isTotals,
    isExpandableHeader,
    isGroupHeader,
    rowDetailsForCellCss,
  };

  function renderRowContent(): ReactElement {
    const cells = isKeptGroupRow
      ? []
      : getRowCellLayout({
          columns,
          columnSizes,
          row,
          rowApi,
          level,
          dragData,
          tableState,
          isHeader,
          isTotals,
          isExpandableHeader,
          isGroupHeader,
          hasExpandableHeader,
          sortOn,
        });

    const extraLines = getExtraLines(row, cells);
    const lineCount = 1 + extraLines.length;
    // One track per rendered cell: a colspan already includes the widths of the columns it covers.
    const gridColumns =
      lineCount > 1 && as !== "table"
        ? cells
            .filter(isDefined)
            .map((cell) => cellWidth(rowDetailsForCellCss, cell))
            .join(" ")
        : undefined;
    const rowClass = `${BorderHoverParent}${showRowHoverColor ? ` ${RowHoverClass}` : ""}`;

    // CSS Grid and native tables reserve space for shared cells on every subsequent line.
    const renderedLines =
      lineCount > 1 &&
      extraLines.map((line, i) => {
        const rendered = line.map((cell) => renderCell(rowCellRenderProps, cell, i + 1, lineCount));
        return as === "table" ? (
          <tr key={i} css={rowCss} className={rowClass} data-gridrow>
            {rendered}
          </tr>
        ) : (
          rendered
        );
      });
    return (
      <>
        <RowTag
          css={gridColumns ? { ...rowCss, ...Css.dg.gtc(gridColumns).$ } : rowCss}
          {...others}
          data-gridrow
          {...getCount(row.id)}
          ref={ref}
          className={rowClass}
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
            // Hidden columns and columns covered by a colspan have no cell.
            cells.map((cell) => (cell ? renderCell(rowCellRenderProps, cell, 0, lineCount) : null))
          )}
          {as !== "table" && renderedLines}
        </RowTag>
        {as === "table" && renderedLines}
      </>
    );
  }

  return row.draggable ? (
    <div
      css={containerCss}
      // these events are necessary to get the dragged-over row for the drop event
      // and spacer styling
      onDrop={(evt) => onDrop?.(row, evt)}
      onDragEnter={(evt) => onDragEnter?.(row, evt)}
      onDragOver={(evt) => {
        // when the event isn't called due to debounce, we still need to
        // call preventDefault for the drop event to fire
        evt.preventDefault();
        onDragOverDebounced(row, evt);
      }}
    >
      {renderRowContent()}
    </div>
  ) : (
    renderRowContent()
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
  dragData: DragData<R>;
  isHeader: boolean;
  isTotals: boolean;
  isExpandableHeader: boolean;
  isGroupHeader: boolean;
  rowDetailsForCellCss: RowDetailsForCellCss;
};

function renderCell<R extends Kinded>(
  props: RowCellRenderProps<R>,
  cell: ResolvedCell<R>,
  lineIndex: number,
  lineCount: number,
): ReactNode {
  const { as, rs, style, cellHighlight, disableColumnResizing, tableState, dragData, rowDetailsForCellCss } = props;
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

  const controlNodes =
    lineIndex === 0 && isFirstContentColumn && controlColumns.length > 0
      ? controlColumns.flatMap((controlColumn) => {
          const maybeControl = applyRowFn(controlColumn, row, rowApi, level, isExpanded, dragData);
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
      : [];
  // Keep the collapse toggle and checkbox outside a row link so they do not navigate.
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

  const rowSpan = cell.extraLines ? 1 : lineCount;
  const css = cellCss(rowDetailsForCellCss, cell, {
    alignment,
    split: lineCount > 1 ? { rowSpan, hasNextLine: lineIndex + rowSpan < lineCount } : undefined,
    isHighlighted: applyCellHighlight && isCellActive,
  });

  return renderCellElement({
    key: columnIndex,
    as,
    head: isHeader || isTotals || isExpandableHeader || isGroupHeader,
    colSpan: currentColspan,
    rowSpan: rowSpan > 1 ? rowSpan : undefined,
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
  /** Whether this row is draggable, usually to allow drag & drop reordering of rows */
  draggable?: boolean;
  /** Image src for the row, to be used for card view */
  imgSrc?: string;
  /** Paints the row with `Tokens.AiFieldBg`. Use `() => boolean` to read MobX without rebuilding `rows`. */
  aiMode?: MaybeFn<boolean>;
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

/** True when a collapse or select renderer is blank (totals, expandable header, group header), so we don't leave a gap. */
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
