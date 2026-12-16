import type { ReactNode } from "react";
import type { GridCellContent } from "src/components/Table/components/cell";
import type { GridDataRow } from "src/components/Table/components/Row";
import type { GridRowApi } from "src/components/Table/GridTableApi";
import type { GridColumnWithId, Kinded } from "src/components/Table/types";
import { isContentColumn, isUnmeasuredFrSize } from "src/components/Table/utils/columns";
import { ensureClientSideSortValueIsSortable } from "src/components/Table/utils/sortRows";
import type { SortOn, TableState } from "src/components/Table/utils/TableState";
import { applyRowFn, type DragData, isGridCellContent } from "src/components/Table/utils/utils";
import { beamRightPaneWidthVar, beamSideNavLayoutWidthVar } from "src/layouts/layoutVars";

/** Layout facts for one rendered cell, worked out before rendering so the render paths keep no running state. */
export type ResolvedCell<R extends Kinded> = {
  /** The column to render. For expandable header rows, a hidden-on-expand column hands its slot to the next cell. */
  column: GridColumnWithId<R>;
  columnIndex: number;
  maybeContent: ReactNode | GridCellContent;
  extraLines?: readonly GridCellContent[];
  isExpanded: boolean;
  colspan: number;
  isFirstContentColumn: boolean;
  /** How many expanded columns are left in the current group; 0 marks the group's last column (header/totals rows). */
  expandedCountRemaining: number;
  /** Set once the probe has measured the offset columns, see `stickyFor`. */
  sticky: { side: "left" | "right"; left: string; right: string } | undefined;
  /** Width of the sticky-left cells before this one. */
  minStickyLeftOffset: number;
  /** Head cells divide at their right edge, except at a layout gutter, which reads as part of its neighbor. */
  hasRightDivider: boolean;
  /** The cell's width as a `calc()` body, summing the spanned column sizes. */
  widthCalc: string;
};

/** `undefined` marks a column that renders nothing: hidden on expand, or covered by an earlier colspan. */
export type RowCellLayout<R extends Kinded> = (ResolvedCell<R> | undefined)[];

type RowCellLayoutProps<R extends Kinded> = {
  columns: GridColumnWithId<R>[];
  columnSizes: string[];
  row: GridDataRow<R>;
  rowApi: GridRowApi<R>;
  level: number;
  dragData: DragData<R>;
  tableState: Pick<TableState<R>, "isExpandedColumn" | "numberOfExpandedChildren">;
  isHeader: boolean;
  isTotals: boolean;
  isExpandableHeader: boolean;
  isGroupHeader: boolean;
  hasExpandableHeader: boolean;
  sortOn: SortOn;
};

/** Walks a row's columns once, returning each cell's layout so cells can render independently of each other. */
export function getRowCellLayout<R extends Kinded>(props: RowCellLayoutProps<R>): RowCellLayout<R> {
  const { columns, columnSizes, row, rowApi, level, dragData, tableState } = props;
  const { isHeader, isTotals, isExpandableHeader, isGroupHeader, hasExpandableHeader, sortOn } = props;
  const isHead = isHeader || isTotals || isExpandableHeader || isGroupHeader;

  let currentColspan = 1;
  // Keep a running count of how many expanded columns are being shown.
  let currentExpandedColumnCount = 0;
  let foundFirstContentColumn = false;
  let minStickyLeftOffset = 0;
  let expandColumnHidden = false;

  return columns.map((originalColumn, columnIndex) => {
    // If the expandable column was hidden, then we need to look at the previous column to format the `expandHeader` and 'header' kinds correctly.
    const maybeExpandedColumn = expandColumnHidden ? columns[columnIndex - 1] : originalColumn;

    // Figure out if this column should be considered 'expanded' or not. If the column is hidden on expand, then we need to look at the previous column to see if it's expanded.
    const isExpanded = tableState.isExpandedColumn(maybeExpandedColumn.id);
    // If the column is hidden on expand, we don't render it. We flag that it was hidden, so the next column can render this column's "expandHeader" property.
    if (originalColumn.hideOnExpand && isExpanded) {
      expandColumnHidden = true;
      return undefined;
    }

    // Need to keep track of the expanded columns so we can add borders as expected for the header rows
    const expandedChildren = isExpanded ? tableState.numberOfExpandedChildren(maybeExpandedColumn.id) : 0;
    // Subtract 1 if the column is hidden on expand, since we're not rendering it.
    const numExpandedColumns = expandedChildren ? expandedChildren - (maybeExpandedColumn.hideOnExpand ? 1 : 0) : 0;

    // If we're rendering the Expandable Header row, then we might need to render the previous column's `expandHeader` property in the case where the column is hidden on expand.
    const column = isExpandableHeader ? maybeExpandedColumn : originalColumn;

    const isFirstContentColumn = isContentColumn(column) && !foundFirstContentColumn;
    // Flag the column itself, even when a colspan covers it, so a later column isn't treated as the first.
    foundFirstContentColumn ||= isFirstContentColumn;

    // When using the variation of the table with an EXPANDABLE_HEADER, then our HEADER and TOTAL rows have special border styling.
    // Keep track of when we get to the last expanded column so we can apply this styling properly.
    if (hasExpandableHeader && (isHeader || isTotals)) {
      // When the value is 0, then we have started over. If the current column `isExpanded`, then store the number of expandable columns.
      if (currentExpandedColumnCount === 0 && isExpanded) {
        currentExpandedColumnCount = numExpandedColumns;
      } else if (currentExpandedColumnCount > 0) {
        // Once the value equals 0, the group's last-column styling applies.
        currentExpandedColumnCount -= 1;
      }
    }

    // Reset the expandColumnHidden flag once done with logic based upon it.
    expandColumnHidden = false;

    // Decrement colspan count and skip if greater than 1.
    if (currentColspan > 1) {
      currentColspan -= 1;
      return undefined;
    }

    const maybeContent =
      isGroupHeader && column.groupId
        ? column.groupLabel
        : applyRowFn(column, row, rowApi, level, isExpanded, dragData);
    ensureClientSideSortValueIsSortable(sortOn, isHead, column, columnIndex, maybeContent);
    const content = isGridCellContent(maybeContent) ? maybeContent : undefined;

    // Group spans follow the visible leaves. Expandable headers span their expanded children.
    currentColspan =
      isGroupHeader && column.groupId
        ? consecutiveGroupSpan(columns, columnIndex)
        : (content?.colspan ?? (isExpandableHeader ? numExpandedColumns + 1 : 1));

    const sticky = stickyFor(columnSizes, columnIndex, content?.sticky || column.sticky);
    const cellMinStickyLeftOffset = minStickyLeftOffset;
    // This relies on our column sizes being pixel values, which `useSetupColumnSizes` calculates.
    minStickyLeftOffset += sticky?.side === "left" ? parseInt(columnSizes[columnIndex].replace("px", ""), 10) : 0;

    const nextColumn = columns[columnIndex + currentColspan];
    return {
      column,
      columnIndex,
      maybeContent,
      extraLines: isHead ? undefined : content?.extraLines,
      isExpanded,
      colspan: currentColspan,
      isFirstContentColumn,
      expandedCountRemaining: currentExpandedColumnCount,
      sticky,
      minStickyLeftOffset: cellMinStickyLeftOffset,
      hasRightDivider: !!nextColumn && !column.isLayoutGutter && !nextColumn.isLayoutGutter,
      widthCalc: columnSizes.slice(columnIndex, columnIndex + currentColspan).join(" + "),
    };
  });
}

/** Groups cells after the first line by line index. Throws if split columns disagree on the count. */
export function getExtraLines<R extends Kinded>(row: GridDataRow<R>, cells: RowCellLayout<R>): ResolvedCell<R>[][] {
  const lines: ResolvedCell<R>[][] = [];
  let firstColumnId: string | undefined;
  for (const cell of cells) {
    if (!cell?.extraLines) continue;
    // The first split column establishes the count. A missing cell would shift later values into the wrong column.
    if (firstColumnId === undefined) {
      firstColumnId = cell.column.id;
    } else if (cell.extraLines.length !== lines.length) {
      throw new Error(
        `Row ${row.kind} ${row.id}: split columns ${firstColumnId} (${lines.length + 1}) and ${cell.column.id} (${cell.extraLines.length + 1}) must have the same line count`,
      );
    }
    // For three items, the first stays in the original row and lines[0] and lines[1] hold items two and three.
    cell.extraLines.forEach((maybeContent, index) => {
      const line = (lines[index] ??= []);
      line.push({ ...cell, maybeContent });
    });
  }
  return lines;
}

/**
 * Pins a cell once its offset columns are measured. Offsets summed from `fr` calc() fallbacks resolve against
 * the scroll container instead of the row, so they leave gaps between sticky cells (e.g. with a right pane open).
 */
function stickyFor(
  columnSizes: string[],
  columnIndex: number,
  side: "left" | "right" | undefined,
): ResolvedCell<any>["sticky"] {
  if (!side) return undefined;
  const offsetSizes = side === "left" ? columnSizes.slice(0, columnIndex + 1) : columnSizes.slice(columnIndex + 1);
  if (offsetSizes.some(isUnmeasuredFrSize)) return undefined;
  const left =
    side === "left"
      ? columnIndex === 0
        ? `var(${beamSideNavLayoutWidthVar}, 0px)`
        : `calc(var(${beamSideNavLayoutWidthVar}, 0px) + (${columnSizes.slice(0, columnIndex).join(" + ")}))`
      : "auto";
  // Offset by the open right pane so sticky-right cells pin to the clear edge, not under it (0 when closed).
  const right =
    side === "right"
      ? columnIndex + 1 === columnSizes.length
        ? `var(${beamRightPaneWidthVar}, 0px)`
        : `calc(var(${beamRightPaneWidthVar}, 0px) + (${columnSizes.slice(columnIndex + 1 - columnSizes.length).join(" + ")}))`
      : "auto";
  return { side, left, right };
}

/** How many visible columns, starting here, share this column's group id. */
function consecutiveGroupSpan<R extends Kinded>(columns: GridColumnWithId<R>[], columnIndex: number): number {
  const groupId = columns[columnIndex]?.groupId;
  if (!groupId) return 1;
  let span = 1;
  while (columns[columnIndex + span]?.groupId === groupId) span += 1;
  return span;
}
