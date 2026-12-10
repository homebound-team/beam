import { observer } from "mobx-react";
import React, { type ReactElement, useCallback, useContext, useRef } from "react";
import { mergeProps } from "react-aria";
import {
  defaultRenderFn,
  type GridCellContent,
  headerRenderFn,
  type RenderCellFn,
  rowClickRenderFn,
  rowLinkRenderFn,
  withRowControls,
} from "src/components/Table/components/cell";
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
import {
  beamCollapseColumnId,
  collapseTogglePx,
  isContentColumn,
  isUnmeasuredFrSize,
  parseWidthToPx,
} from "src/components/Table/utils/columns";
import { beamRowActionsColumnId } from "src/components/Table/utils/rowActions";
import { DraggedOver, type RowState } from "src/components/Table/utils/RowState";
import { ensureClientSideSortValueIsSortable } from "src/components/Table/utils/sortRows";
import { TableStateContext } from "src/components/Table/utils/TableState";
import {
  applyRowFn,
  type DragData,
  emptyCell,
  EXPANDABLE_HEADER,
  getAlignment,
  getColumnBorderCss,
  getFirstOrLastCellCss,
  getJustification,
  GROUP_HEADER,
  HEADER,
  isGridCellContent,
  KEPT_GROUP,
  reservedRowKinds,
  toContent,
  TOTALS,
} from "src/components/Table/utils/utils";
import { Css, maybeCssVar, Palette, type Properties, Tokens } from "src/Css";
import { beamRightPaneWidthVar, beamSideNavLayoutWidthVar } from "src/layouts/layoutVars";
import type { AnyObject } from "src/types";
import { isFunction } from "src/utils/helpers";
import { zIndices } from "src/utils/zIndices";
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
  const { api } = tableState;
  const columns = tableState.layoutColumns;
  const controlColumns = tableState.controlColumns;
  const columnStripeColor = style.columnStripeColor;
  const { row, api: rowApi, isActive, isKept: isKeptRow, isLastKeptRow, level, aiMode } = rs;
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
  // Always false or undefined for `reservedRowKinds`, so headers and totals never link or hover
  const { hasRowAction, link: rowLink, hasOnClick } = rs;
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

  let currentColspan = 1;
  // Keep a running count of how many expanded columns are being shown.
  let currentExpandedColumnCount: number = 0;
  let foundFirstContentColumn = false;
  let minStickyLeftOffset = 0;
  let expandColumnHidden = false;

  // used to render the whole row when dragging with the handle
  const ref = useRef<HTMLTableRowElement>(null);

  // debounce drag over callback to avoid excessive re-renders
  const dragOverCallback = useCallback(
    (row: GridDataRow<R>, evt: React.DragEvent<HTMLElement>) => onDragOver?.(row, evt),
    [onDragOver],
  );
  // when the event is not called, we still need to call preventDefault
  const onDragOverDebounced = useDebouncedCallback(dragOverCallback, 100);

  const RowContent = () => (
    <RowTag
      css={rowCss}
      {...others}
      data-gridrow
      {...getCount(row.id)}
      ref={ref}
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
        columns.map((column, columnIndex) => {
          // If the expandable column was hidden, then we need to look at the previous column to format the `expandHeader` and 'header' kinds correctly.
          const maybeExpandedColumn = expandColumnHidden ? columns[columnIndex - 1] : column;

          // Figure out if this column should be considered 'expanded' or not. If the column is hidden on expand, then we need to look at the previous column to see if it's expanded.
          const isExpanded = tableState.isExpandedColumn(maybeExpandedColumn.id);
          // If the column is hidden on expand, we don't want to render it. We'll flag that it was hidden, so on the next column we can render this column's "expandHeader" property.
          if (column.hideOnExpand && isExpanded) {
            expandColumnHidden = true;
            return <></>;
          }

          // Need to keep track of the expanded columns so we can add borders as expected for the header rows
          const numExpandedColumns = isExpanded
            ? tableState.numberOfExpandedChildren(maybeExpandedColumn.id)
              ? // Subtract 1 if the column is hidden on expand, since we're not rendering it.
                tableState.numberOfExpandedChildren(maybeExpandedColumn.id) - (maybeExpandedColumn.hideOnExpand ? 1 : 0)
              : 0
            : 0;

          // If we're rendering the Expandable Header row, then we might need to render the previous column's `expandHeader` property in the case where the column is hidden on expand.
          column = isExpandableHeader ? maybeExpandedColumn : column;

          const isFirstContentColumn = isContentColumn(column) && !foundFirstContentColumn;
          // Flag the column itself. Headers don't apply the first-content styles, so if we flagged those we'd mark every header cell.
          foundFirstContentColumn ||= isFirstContentColumn;
          const applyFirstContentColumnStyles = !isHeader && isFirstContentColumn;

          // When using the variation of the table with an EXPANDABLE_HEADER, then our HEADER and TOTAL rows have special border styling
          // Keep track of the when we get to the last expanded column so we can apply this styling properly.
          if (hasExpandableHeader && (isHeader || isTotals)) {
            // When the value of `currentExpandedColumnCount` is 0, then we have started over.
            // If the current column `isExpanded`, then store the number of expandable columns.
            if (currentExpandedColumnCount === 0 && isExpanded) {
              currentExpandedColumnCount = numExpandedColumns;
            } else if (currentExpandedColumnCount > 0) {
              // If value is great than 0, then decrement. Once the value equals 0, then the special styling will be applied below.
              currentExpandedColumnCount -= 1;
            }
          }

          // Reset the expandColumnHidden flag once done with logic based upon it.
          expandColumnHidden = false;

          // Decrement colspan count and skip if greater than 1.
          if (currentColspan > 1) {
            currentColspan -= 1;
            return null;
          }

          // Combine all our drag stuff into a mini-context/parameter object...
          const dragData: DragData<R> = {
            rowRenderRef: ref,
            onDragStart,
            onDragEnd,
            onDrop,
            onDragEnter,
            onDragOver: onDragOverDebounced,
          };

          const maybeContent =
            isGroupHeader && column.groupId
              ? column.groupLabel
              : applyRowFn(column as GridColumnWithId<R>, row, rowApi, level, isExpanded, dragData);
          // A cell opts out of the row's `link` / `onClick` with its own `wrapAction`, and a cell `onClick` always does, so links don't nest.
          const cellOptsOutRowAction =
            isGridCellContent(maybeContent) && (maybeContent.wrapAction === false || !!maybeContent.onClick);
          const wrapAction = column.wrapAction !== false && !cellOptsOutRowAction;

          // Group spans follow the visible leaves. Expandable headers span their expanded children.
          const groupSpan = isGroupHeader && column.groupId ? consecutiveGroupSpan(columns, columnIndex) : 1;
          currentColspan =
            isGroupHeader && column.groupId
              ? groupSpan
              : isGridCellContent(maybeContent) && typeof maybeContent.colspan === "number"
                ? maybeContent.colspan
                : isExpandableHeader
                  ? numExpandedColumns + 1
                  : 1;
          const canSortColumn =
            (sortOn === "client" && column.clientSideSort !== false) ||
            (sortOn === "server" && !!column.serverSideSortKey);
          const alignment = isGroupHeader ? "center" : getAlignment(column, maybeContent);
          const justificationCss = getJustification(column, maybeContent, as, alignment);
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
            isFirstContentColumn && controlColumns.length > 0
              ? controlColumns.flatMap((controlColumn) => {
                  const maybeControl = applyRowFn(controlColumn, row, rowApi, level, isExpanded, dragData);
                  if (isEmptyContent(maybeControl)) return [];
                  // A row with no children doesn't get a chevron, but we still hold its width so the checkbox lines up.
                  if (controlColumn.id === beamCollapseColumnId && !showsCollapseToggle(row, isKeptRow)) {
                    return [
                      <span
                        key={controlColumn.id}
                        aria-hidden
                        css={Css.fs0.df.aic.h("1lh").mh0.wPx(collapseTogglePx).$}
                      />,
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

          ensureClientSideSortValueIsSortable(
            sortOn,
            isHeader || isTotals || isExpandableHeader || isGroupHeader,
            column,
            columnIndex,
            maybeContent,
          );

          const stickySide = ((isGridCellContent(maybeContent) && maybeContent.sticky) || column.sticky) ?? undefined;
          // Hold off pinning until the probe measures. Offsets summed from `fr` calc() fallbacks resolve against
          // the scroll container instead of the row, so they leave gaps between sticky cells (e.g. with a right pane open).
          const stickyOffsetSizes =
            stickySide === "left" ? columnSizes.slice(0, columnIndex + 1) : columnSizes.slice(columnIndex + 1);
          const maybeSticky = stickySide && !stickyOffsetSizes.some(isUnmeasuredFrSize) ? stickySide : undefined;

          const stickyLeft =
            maybeSticky === "left"
              ? columnIndex === 0
                ? `var(${beamSideNavLayoutWidthVar}, 0px)`
                : `calc(var(${beamSideNavLayoutWidthVar}, 0px) + (${columnSizes.slice(0, columnIndex).join(" + ")}))`
              : "auto";
          // Offset by the open right pane so sticky-right cells pin to the clear edge, not under it (0 when closed).
          const stickyRight =
            maybeSticky === "right"
              ? columnIndex + 1 === columnSizes.length
                ? `var(${beamRightPaneWidthVar}, 0px)`
                : `calc(var(${beamRightPaneWidthVar}, 0px) + (${columnSizes.slice(columnIndex + 1 - columnSizes.length).join(" + ")}))`
              : "auto";
          const maybeStickyColumnStyles =
            maybeSticky && columnSizes
              ? Css.sticky
                  .z(zIndices.tableStickyColumn)
                  .bgColor(Tokens.Surface)
                  .left(stickyLeft)
                  .right(stickyRight)
                  // Pinned columns eat too much of a phone-width viewport, so let them scroll with the rest.
                  // `relative` (not `static`) keeps a positioning context for the resize handle.
                  .ifSm.relative.left("auto")
                  .right("auto").$
              : {};

          // This relies on our column sizes being defined in pixel values, which is currently true as we calculate to pixel values in the `useSetupColumnSizes` hook
          minStickyLeftOffset += maybeSticky === "left" ? parseInt(columnSizes[columnIndex].replace("px", ""), 10) : 0;

          const cellId = `${row.kind}_${row.id}_${column.id}`;
          const applyCellHighlight = cellHighlight && !!column.id && !isHeader && !isTotals && !isGroupHeader;
          const isCellActive = tableState.activeCellId === cellId;

          // Note that it seems expensive to calc a per-cell class name/CSS-in-JS output,
          // vs. setting global/table-wide CSS like `style.cellCss` on the root grid div with
          // a few descendent selectors. However, that approach means the root grid-applied
          // CSS has a high-specificity and so its harder for per-page/per-cell business logic
          // to override it. So, we just calc the combined table-wide+per-cell-overridden CSS here,
          // in a very CSS-in-JS idiomatic manner.
          //
          // In practice we've not seen any performance issues with this from our "large but
          // not Google spreadsheets" tables.

          // Head cells divide at their right edge, except at a layout gutter, which should read as part of its neighbor.
          const nextColumn = columns[columnIndex + currentColspan];
          const hasRightDivider = !!nextColumn && !column.isLayoutGutter && !nextColumn.isLayoutGutter;

          const cellCss = {
            // Adding `display: flex` so we can align content within the cells, unless it is displayed as a `table`, then use `table-cell`.
            // For virtual tables (non-table), use `flex: none` to ensure cells stay their defined widths.
            ...Css.df.if(as === "table").dtc.else.fn.$,
            // Apply sticky column/cell styles
            ...maybeStickyColumnStyles,
            // Apply any static/all-cell styling
            ...style.cellCss,
            // Apply between-row cell styling for body rows.
            ...(isBodyRow && style.betweenRowsCss),
            ...(isFirstHeadCellRow && style.firstRowCellCss),
            ...(isLastBodyRow && style.lastRowCellCss),
            // Trailing companion sits directly under this row — clear the bottom inset separator so
            // the companion owns the group divider instead.
            ...(hasTrailingCompanion && Css.bsh0.$),
            // Then override with first/last cell styling
            ...getFirstOrLastCellCss(style, columnIndex, columns, currentColspan),
            ...(columnIndex === 0 && isFirstHeadCellRow && style.firstRowFirstCellCss),
            ...(columnIndex === columns.length - 1 && isFirstHeadCellRow && style.firstRowLastCellCss),
            ...(columnIndex === 0 && isLastBodyRow && style.lastRowFirstCellCss),
            ...(columnIndex === columns.length - 1 && isLastBodyRow && style.lastRowLastCellCss),
            // Then override with per-cell/per-row justification
            ...justificationCss,
            // Then apply any header-specific override
            ...(isHeader && style.headerCellCss),
            // Then apply any totals-specific override
            ...(isTotals && style.totalsCellCss),
            ...(isTotals &&
              hasExpandableHeader &&
              Css.boxShadow(`inset 0 -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`).$),
            // Then apply any expandable header specific override
            ...(isExpandableHeader && style.expandableHeaderCss),
            // Add right border on expandable header cells except the last column
            ...(isExpandableHeader && hasRightDivider && style.expandableHeaderNonLastColumnCss),
            ...(isGroupHeader && style.groupHeaderCss),
            ...(columnStripeColor && stripedColumnIds?.has(column.id) && Css.bgColor(maybeCssVar(columnStripeColor)).$),
            // A leaf background is explicit and wins over the stripe.
            ...(column.bgColor && Css.bgColor(column.bgColor).$),
            // Conditionally apply the right border styling for the header or totals row when using expandable tables
            // Only apply if not the last column in the table AND when this column is the last column in the group of expandable column or not expanded AND
            ...(hasExpandableHeader &&
              hasRightDivider &&
              (isHeader || isTotals) &&
              currentExpandedColumnCount === 0 &&
              Css.boxShadow(`inset -1px -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`).$),
            // Or level-specific styling
            ...(isBodyRow && levelStyle?.cellCss),
            // Level specific styling for the first content column
            ...(applyFirstContentColumnStyles && levelStyle?.firstContentColumn),
            // pl3 above is only for tables without a chevron. Hierarchy padding replaces it when we have a collapse column.
            // Cards indent the whole row, so don't also pad the cell.
            ...(isBodyRow &&
              applyFirstContentColumnStyles &&
              hierarchyFirstContentCss({
                level,
                skipIndent: levelIndent !== undefined || !hasCollapseColumn,
                hasChildren: !!row.children?.length,
                topLevelHasChildren: tableState.topLevelHasChildren,
              })),
            // Apply any declarative column border styling after header/body defaults.
            ...getColumnBorderCss(column.border, style),
            // The specific cell's css (if any from GridCellContent)
            ...rowStyleCellCss,
            // Active/pinned blue selection fills have no semantic token yet — keep Blue50 default.
            ...(isActive ? Css.bgColor(style.activeBgColor ?? Palette.Blue50).$ : {}),
            // Add any cell specific style overrides
            ...(isGridCellContent(maybeContent) && maybeContent.typeScale
              ? Css.typography(maybeContent.typeScale).$
              : {}),
            // AI text treatment, before the cell's `css` so callers can still override it
            ...(isGridCellContent(maybeContent) && maybeContent.aiMode && Css.fw6.color(Tokens.AiFieldFg).$),
            ...(isBodyRow &&
              (column.isField || (isGridCellContent(maybeContent) && maybeContent.field)) &&
              style.fieldCellCss),
            // Row action buttons are 28px, so pad them to center on the first line of text. Only body rows in flexible tables:
            // header and totals cells would grow, and fixed rows already center the buttons.
            ...(isBodyRow &&
              style.presentationSettings?.wrap &&
              column.id === beamRowActionsColumnId &&
              hierarchyRowActionsCellCss({ level, topLevelHasChildren: tableState.topLevelHasChildren })),
            // And any cell specific css
            ...(isGridCellContent(maybeContent) && maybeContent.css ? maybeContent.css : {}),
            // Apply kept last row styling per-cell
            ...(isLastKeptRow && style.keptLastRowCss),
            // Apply the blue highlight to every pinned row's cells, including a pinned parent's children (wins over `isActive`)
            ...(showsPinned && style.pinnedRowCss),
            // AI wash wins over pinned/active; reserved kinds never get it.
            ...(aiMode && !reservedRowKinds.includes(row.kind) && Css.bgColor(Tokens.AiFieldBg).$),
            // Apply cell highlight styles to active cell and hover
            ...Css.if(applyCellHighlight && isCellActive).br4.boxShadow(
              `inset 0 0 0 1px ${maybeCssVar(Tokens.FocusRingInset)}`,
            ).$,
            // Define the width of the column on each cell. Supports col spans.
            // If we have a 'levelIndent' defined, then subtract that amount from the first content column's width to ensure all columns will still line up properly.
            ...Css.w(
              `calc(${columnSizes.slice(columnIndex, columnIndex + currentColspan).join(" + ")}${
                applyFirstContentColumnStyles && levelIndent ? ` - ${levelIndent}px` : ""
              })`,
            ).$,
            // Gutter columns are budgeted at pageContentGutterPx; strip cell padding so flex min-content does not exceed that width.
            ...(column.isLayoutGutter && Css.px0.mw0.$),
          };

          const cellOnClick = applyCellHighlight ? () => api.setActiveCellId(cellId) : undefined;
          const tooltip = isGridCellContent(maybeContent) ? maybeContent.tooltip : undefined;

          // The link only wraps the label (so the checkbox and chevron don't navigate), so this cell can't also be the link.
          const renderFn: RenderCellFn<any> = contentRowLink
            ? isHeader || isTotals || isExpandableHeader || isGroupHeader
              ? headerRenderFn(column, as, currentColspan)
              : defaultRenderFn(as, currentColspan)
            : rowLink && wrapAction
              ? rowLinkRenderFn(as, currentColspan, rowLink)
              : isHeader || isTotals || isExpandableHeader || isGroupHeader
                ? headerRenderFn(column, as, currentColspan)
                : hasOnClick && wrapAction
                  ? rowClickRenderFn(as, currentColspan, () => rs.callOnClick())
                  : defaultRenderFn(as, currentColspan);

          const cellElement = renderFn(columnIndex, cellCss, renderedContent, row, undefined, cellOnClick, tooltip);

          // Add resize handle for header rows when resizing is enabled
          // Only add handle on the right border (not for the last column)
          // Skip action and layout gutter columns as they should not be resizable
          if (
            !disableColumnResizing &&
            isHeader &&
            columnIndex < columns.length - 1 &&
            currentColspan === 1 &&
            isContentColumn(column)
          ) {
            // Parse current width - if not in pixels, use a fallback or skip resize handle
            const currentSizeStr = columnSizes[columnIndex];
            const minWidthPx = column.mw ? parseInt(column.mw.replace("px", ""), 10) : 100;
            // This fallback shouldn't happen in practice: columns are locked to pixel widths on first resize,
            // and resizedWidths should always contain the current width after that point. However, we handle
            // the edge case of initial render with percentage/calc() columns before any resize has occurred.
            const currentWidthPx =
              parseWidthToPx(currentSizeStr, undefined) ?? resizedWidths?.[column.id] ?? minWidthPx;

            // The resize handle uses position:absolute, which needs a positioning context (relative/sticky/fixed).
            // Only add position:relative if the cell isn't already sticky, since sticky provides its own positioning context.
            // Overriding sticky with relative would break the sticky behavior and cause gaps in the header.
            const cellElementWithHandle = React.cloneElement(
              cellElement as React.ReactElement,
              mergeProps(
                (cellElement as React.ReactElement<{ children?: React.ReactNode }>).props,
                Css.props({ ...(!maybeSticky && Css.relative.$) }),
                {
                  children: (
                    <>
                      {(cellElement as React.ReactElement<{ children?: React.ReactNode }>).props.children}
                      <ColumnResizeHandle
                        columnId={column.id}
                        columnIndex={columnIndex}
                        currentWidth={currentWidthPx}
                        minWidth={minWidthPx}
                        onResize={(colId, width) => setResizedWidth?.(colId, width, columnIndex)}
                        calculatePreviewWidth={calculatePreviewWidth}
                      />
                    </>
                  ),
                },
              ),
            );
            return cellElementWithHandle;
          }

          return cellElement;
        })
      )}
    </RowTag>
  );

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
      {RowContent()}
    </div>
  ) : (
    <>{RowContent()}</>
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
   * Makes the row a link to this URL. Throws if `onClick` is also set.
   *
   * Clicking a cell with its own `onClick` or `wrapAction: false`, or in a column with `wrapAction: false`, does not
   * follow the link. Header, totals, and other reserved rows ignore it.
   */
  link?: string;
  /**
   * Fires when the row is clicked, for an action on the page instead of navigation. Throws if `link` is also set.
   *
   * Use `useGridTableApi` for the table's api. An `api: GridTableApi<R>` argument here would stop TypeScript
   * from accepting a `GridDataRow<ChildRow>` in a `GridDataRow<Row>`'s `children`.
   */
  onClick?: VoidFunction;
} & IfAny<R, AnyObject, DiscriminateUnion<R, "kind", R["kind"]>>;

// Used by TextFieldBase to set a border when the row is being hovered over
export const BorderHoverParent = "beam-bhp";
export const BorderHoverChild = "beam-bhc";

/** Class paired with `rowHoverBgVar` in Row.css.ts for cell hover fill. */
export const RowHoverClass = "beam-row-hover";
/** CSS custom property for the row hover background color applied to cells. */
export const rowHoverBgVar = "--beam-row-hover-bg";

/** How many visible columns, starting here, share this column's group id. */
function consecutiveGroupSpan<R extends Kinded>(columns: GridColumnWithId<R>[], columnIndex: number): number {
  const groupId = columns[columnIndex]?.groupId;
  if (!groupId) return 1;
  let span = 1;
  while (columns[columnIndex + span]?.groupId === groupId) span += 1;
  return span;
}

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
