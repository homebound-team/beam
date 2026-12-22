import type { GridCellContent } from "src/components/Table/components/cell";
import { changeCss, type GridStyle } from "src/components/Table/TableStyles";
import type {
  GridCellAlignment,
  GridChangeState,
  GridColumnWithId,
  Kinded,
  RenderAs,
} from "src/components/Table/types";
import { beamRowActionsColumnId } from "src/components/Table/utils/rowActions";
import type { ResolvedCell } from "src/components/Table/utils/rowCellLayout";
import {
  getColumnBorderCss,
  getFirstOrLastCellCss,
  getJustification,
  isGridCellContent,
} from "src/components/Table/utils/utils";
import { Css, maybeCssVar, Palette, type Properties, Tokens } from "src/Css";
import { zIndices } from "src/utils/zIndices";

/** The row-wide inputs to `cellCss`, built once per row. */
export type RowDetailsForCellCss = {
  as: RenderAs;
  style: GridStyle;
  // `any`, like the table state's `layoutColumns`.
  columns: GridColumnWithId<any>[];
  isHeader: boolean;
  isTotals: boolean;
  isExpandableHeader: boolean;
  isGroupHeader: boolean;
  isBodyRow: boolean;
  /** The top head row, which owns the outer border and corner radius. */
  isFirstHeadCellRow: boolean;
  isLastBodyRow: boolean;
  /** A trailing companion sits directly under this row. */
  hasTrailingCompanion: boolean;
  hasExpandableHeader: boolean;
  stripedColumnIds: ReadonlySet<string> | undefined;
  /** `style.levels` for this row's level, body rows only. */
  levelCellCss: Properties | undefined;
  /** The first content column's level and hierarchy styles; header rows have none. */
  firstContentColumnCss: Properties | undefined;
  /** The first content column narrows by the row's level indent, so columns still line up; header rows don't. */
  firstContentColumnIndent: number | undefined;
  /** Padding for the row actions column, in body rows of flexible tables. */
  rowActionsCellCss: Properties | undefined;
  /** The row's `RowStyle.cellCss`. */
  rowStyleCellCss: Properties | undefined;
  isActive: boolean;
  isLastKeptRow: boolean;
  showsPinned: boolean;
  /** The row's `aiMode` background, already limited to non-reserved kinds. */
  aiWash: boolean;
  /** The row's `change`, already limited to non-reserved kinds. */
  change: GridChangeState | undefined;
};

/** The per-cell inputs to `cellCss`, beyond its layout. */
export type CellCssOpts = {
  alignment: GridCellAlignment;
  /** The active cell of a `cellHighlight` table. */
  isHighlighted: boolean;
};

/**
 * Builds a cell's CSS from layers. Later layers win, so the order below is the precedence.
 *
 * Building CSS per cell, rather than table-wide CSS with descendant selectors, keeps it at a low specificity, so
 * per-page and per-cell styles can override it. Truss compiles the styles to classes, so this only merges objects.
 */
export function cellCss<R extends Kinded>(
  row: RowDetailsForCellCss,
  cell: ResolvedCell<R>,
  opts: CellCssOpts,
): Properties {
  return {
    ...positionCss(row, cell),
    ...tableCss(row, cell),
    ...getJustification(cell.column, cell.maybeContent, row.as, opts.alignment),
    ...headRowCss(row, cell),
    ...columnCss(row, cell),
    ...levelCss(row, cell),
    ...getColumnBorderCss(cell.column.border, row.style),
    ...row.rowStyleCellCss,
    // Active/pinned blue selection fills have no semantic token yet — keep Blue50 default.
    ...(row.isActive && Css.bgColor(row.style.activeBgColor ?? Palette.Blue50).$),
    ...contentCss(row, cell),
    ...rowStateCss(row, cell, opts.isHighlighted),
    ...sizeCss(row, cell),
  };
}

/** Display and sticky positioning. */
function positionCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  return {
    // Flex, so content aligns within the cell. Tables use `table-cell`, and virtual tables `flex: none`, so cells keep
    // their defined widths.
    ...Css.df.if(row.as === "table").dtc.else.fn.$,
    ...(cell.sticky &&
      Css.sticky
        .z(zIndices.tableStickyColumn)
        .bgColor(Tokens.Surface)
        .left(cell.sticky.left)
        .right(cell.sticky.right)
        // Pinned columns eat too much of a phone-width viewport, so let them scroll with the rest.
        // `relative` (not `static`) keeps a positioning context for the resize handle.
        .ifSm.relative.left("auto")
        .right("auto").$),
  };
}

/** The table style's cell defaults, and the table's outer edges and corners. */
function tableCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  const { style, columns, isFirstHeadCellRow, isLastBodyRow } = row;
  const { columnIndex, colspan } = cell;
  const isFirstColumn = columnIndex === 0;
  const isLastColumn = columnIndex === columns.length - 1;
  return {
    ...style.cellCss,
    ...(row.isBodyRow && style.betweenRowsCss),
    ...(isFirstHeadCellRow && style.firstRowCellCss),
    ...(isLastBodyRow && style.lastRowCellCss),
    // A trailing companion owns the group divider, so clear this row's bottom separator.
    ...(row.hasTrailingCompanion && Css.bsh0.$),
    ...getFirstOrLastCellCss(style, columnIndex, columns, colspan),
    ...(isFirstColumn && isFirstHeadCellRow && style.firstRowFirstCellCss),
    ...(isLastColumn && isFirstHeadCellRow && style.firstRowLastCellCss),
    ...(isFirstColumn && isLastBodyRow && style.lastRowFirstCellCss),
    ...(isLastColumn && isLastBodyRow && style.lastRowLastCellCss),
  };
}

/** Header, totals, expandable header and group header rows. */
function headRowCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  const { style, isTotals, isExpandableHeader } = row;
  return {
    ...(row.isHeader && style.headerCellCss),
    ...(isTotals && style.totalsCellCss),
    ...(isTotals &&
      row.hasExpandableHeader &&
      Css.boxShadow(`inset 0 -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`).$),
    ...(isExpandableHeader && style.expandableHeaderCss),
    ...(isExpandableHeader && cell.hasRightDivider && style.expandableHeaderNonLastColumnCss),
    ...(row.isGroupHeader && style.groupHeaderCss),
  };
}

/** Column backgrounds, and the dividers between expanded column groups. */
function columnCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  const { style } = row;
  const { column } = cell;
  return {
    ...(style.columnStripeColor &&
      row.stripedColumnIds?.has(column.id) &&
      Css.bgColor(maybeCssVar(style.columnStripeColor)).$),
    // A leaf background is explicit and wins over the stripe.
    ...(column.bgColor && Css.bgColor(column.bgColor).$),
    // Header and totals rows of an expandable table divide after each group's last column (but not the table's).
    ...(row.hasExpandableHeader &&
      cell.hasRightDivider &&
      (row.isHeader || row.isTotals) &&
      cell.expandedCountRemaining === 0 &&
      Css.boxShadow(`inset -1px -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`).$),
  };
}

/** The row level's styles, and the first content column's hierarchy styles. */
function levelCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  return {
    ...row.levelCellCss,
    ...(cell.isFirstContentColumn && row.firstContentColumnCss),
  };
}

/** Styles that come from the cell's `GridCellContent` and column. */
function contentCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  const { column } = cell;
  const content: GridCellContent | undefined = isGridCellContent(cell.maybeContent) ? cell.maybeContent : undefined;
  return {
    ...(content?.typeScale && Css.typography(content.typeScale).$),
    // AI text treatment, before the cell's `css` so callers can still override it
    ...(content?.aiMode && Css.fw6.color(Tokens.AiFieldFg).$),
    ...(row.isBodyRow && (column.isField || content?.field) && row.style.fieldCellCss),
    ...(column.id === beamRowActionsColumnId && row.rowActionsCellCss),
    ...content?.css,
  };
}

/** Row states that win over the cell's own `css`. */
function rowStateCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>, isHighlighted: boolean): Properties {
  const change = cellChangeState(row, cell);
  return {
    ...(row.isLastKeptRow && row.style.keptLastRowCss),
    // Every pinned row's cells, including a pinned parent's children; wins over `isActive`.
    ...(row.showsPinned && row.style.pinnedRowCss),
    // AI wash wins over pinned/active.
    ...(row.aiWash && Css.bgColor(Tokens.AiFieldBg).$),
    // A draft/version change wins over every other fill, so it stays visible.
    ...(change && changeCss(row.style, change)),
    ...Css.if(isHighlighted).br4.boxShadow(`inset 0 0 0 1px ${maybeCssVar(Tokens.FocusRingInset)}`).$,
  };
}

/** The cell's width, which sums its spanned columns. */
function sizeCss(row: RowDetailsForCellCss, cell: ResolvedCell<any>): Properties {
  const indent = cell.isFirstContentColumn && row.firstContentColumnIndent;
  return {
    ...Css.w(`calc(${cell.widthCalc}${indent ? ` - ${indent}px` : ""})`).$,
    // Gutter columns are budgeted at pageContentGutterPx; strip cell padding so flex min-content does not exceed that width.
    ...(cell.column.isLayoutGutter && Css.px0.mw0.$),
  };
}

/** The cell's own `change`, else its row's. Header-like rows have neither. */
export function cellChangeState(row: RowDetailsForCellCss, cell: ResolvedCell<any>): GridChangeState | undefined {
  if (!row.isBodyRow) return undefined;
  const content = isGridCellContent(cell.maybeContent) ? cell.maybeContent : undefined;
  return content?.change ?? row.change;
}
