import type { ReactNode } from "react";
import { Icon } from "src/components/Icon";
import type { GridCellContent } from "src/components/Table/components/cell";
import { ColumnTooltipIcon } from "src/components/Table/components/ColumnTooltipIcon";
import { ExpandableHeader } from "src/components/Table/components/ExpandableHeader";
import type { GridDataRow } from "src/components/Table/components/Row";
import { SortHeader } from "src/components/Table/components/SortHeader";
import type { GridRowApi } from "src/components/Table/GridTableApi";
import { expandableHeaderRowHeight, type GridStyle } from "src/components/Table/TableStyles";
import type {
  GridCellAlignment,
  GridColumnBorder,
  GridColumnWithId,
  Kinded,
  RenderAs,
} from "src/components/Table/types";
import { Css, type Properties, Tokens } from "src/Css";
import { getButtonOrLink } from "src/utils/getInteractiveElement";
import { isDefined } from "src/utils/helpers";

/** If a column def return just string text for a given row, apply some default styling. */
export function toContent<R extends Kinded>(
  maybeContent: ReactNode | GridCellContent,
  isHeader: boolean,
  canSortColumn: boolean,
  isClientSideSorting: boolean,
  style: GridStyle,
  as: RenderAs,
  alignment: GridCellAlignment,
  column: GridColumnWithId<R>,
  isExpandableHeader: boolean,
  isGroupHeader: boolean,
  isExpandable: boolean,
  minStickyLeftOffset: number,
): ReactNode {
  if (
    (isHeader || isExpandableHeader || isGroupHeader) &&
    isGridCellContent(maybeContent) &&
    isDefined(maybeContent.subText)
  ) {
    throw new Error(`Column ${column.id} sets subText on a header cell, but only body and totals cells show subText`);
  }
  let content = isGridCellContent(maybeContent) ? maybeContent.content : maybeContent;
  if (typeof content === "function") {
    // Actually create the JSX by calling `content()` here (which should be as late as
    // possible, i.e. only for visible rows if we're in a virtual table).
    content = content();
  } else if (as === "virtual" && canSortColumn && isClientSideSorting && isJSX(content)) {
    // When using client-side sorting, we call `applyRowFn` not only during rendering, but
    // up-front against all rows (for the currently sorted column) to determine their
    // sort values.
    //
    // Pedantically this means that any table using client-side sorting should not
    // build JSX directly in its GridColumn functions, but this overhead is especially
    // noticeable for large/virtualized tables, so we only enforce using functions
    // for those tables.
    throw new Error(
      "GridTables with as=virtual & sortable columns should use functions that return JSX, instead of JSX",
    );
  }
  const cellTooltip = isGridCellContent(maybeContent) ? maybeContent.tooltip : undefined;
  // One icon. A header cell tooltip wins over the column tooltip, in the same slot.
  const columnTooltip = !cellTooltip && isHeader ? column.tooltip : undefined;
  const tooltipEl = cellTooltip ? (
    <span css={Css.fs0.mlPx(4).$}>
      <Icon icon="infoCircle" tooltip={cellTooltip} inc={2} color={Tokens.OnSurfaceMuted} />
    </span>
  ) : columnTooltip ? (
    <span css={Css.fs0.mlPx(4).df.aic.$}>
      <ColumnTooltipIcon
        tooltip={columnTooltip}
        color={Tokens.OnSurfaceMuted}
        label={typeof content === "string" ? content : column.name}
      />
    </span>
  ) : null;

  content =
    isGridCellContent(maybeContent) && !!maybeContent.onClick
      ? getButtonOrLink(
          content,
          maybeContent.onClick,
          Css.props(
            Css.maxw100
              .color(Tokens.TextLinkDefault)
              .ta("inherit")
              .if(style?.presentationSettings?.wrap === false).truncate.$,
          ),
        )
      : content;

  if (content && typeof content === "string" && isHeader && canSortColumn) {
    return (
      <SortHeader
        content={content}
        iconOnLeft={alignment === "right"}
        sortKey={column.serverSideSortKey ?? column.id}
        tooltipEl={tooltipEl}
      />
    );
  } else if (content && typeof content === "string" && isExpandableHeader && isExpandable) {
    return (
      <ExpandableHeader
        title={content}
        column={column}
        minStickyLeftOffset={minStickyLeftOffset}
        as={as}
        tooltipEl={tooltipEl}
      />
    );
  } else if (content && typeof content === "string" && isGroupHeader) {
    return (
      <>
        <span css={Css.lineClamp2.mwminc.$}>{content}</span>
        {tooltipEl}
      </>
    );
  } else if (content && typeof content === "string" && isExpandableHeader) {
    return (
      // Expandable-header cells that do not expand match the expandable header cell height.
      <div css={Css.df.aic.hPx(expandableHeaderRowHeight).$}>
        <span css={Css.lineClamp2.mwminc.$}>{content}</span>
        {tooltipEl}
      </div>
    );
  } else if (!isContentEmpty(content) && isHeader && typeof content === "string") {
    return (
      <>
        <span css={Css.lineClamp2.mwminc.$} title={content}>
          {content}
        </span>
        {tooltipEl}
      </>
    );
  }

  if (isHeader || isExpandableHeader || isGroupHeader) {
    return (
      <>
        {content}
        {tooltipEl}
      </>
    );
  }
  return bodyCellContent(
    content,
    isGridCellContent(maybeContent) ? maybeContent.subText : undefined,
    tooltipEl,
    style,
    alignment,
  );
}

/** A body cell's already-called content: fixed rows truncate plain text, empty content shows `style.emptyCell`, and any `subText` goes under it. */
function bodyCellContent(
  content: ReactNode,
  subText: ReactNode,
  tooltipEl: ReactNode,
  style: GridStyle,
  alignment: GridCellAlignment,
): ReactNode {
  const fixed = style?.presentationSettings?.wrap === false;
  const visibleSubText = isContentEmpty(content) ? undefined : subText;

  if (content && fixed && typeof content === "string") {
    // In order to truncate the text properly, then we need to wrap it in another element
    // as our cell element is a flex container, which don't allow for applying truncation styles directly on it.
    return withSubText(
      <>
        <span css={Css.truncate.mw0.$} title={content}>
          {content}
        </span>
        {tooltipEl}
      </>,
      visibleSubText,
      alignment,
      fixed,
    );
  } else if (style.emptyCell && isContentEmpty(content)) {
    // If the content is empty and the user specified an `emptyCell` node, return that.
    return style.emptyCell;
  }
  return withSubText(
    <>
      {content}
      {tooltipEl}
    </>,
    visibleSubText,
    alignment,
    fixed,
  );
}

/** Stacks `GridCellContent.subText` under the cell's content, following the cell's alignment. */
function withSubText(content: ReactNode, subText: ReactNode, alignment: GridCellAlignment, fixed: boolean): ReactNode {
  if (isContentEmpty(subText) || subText === false) return content;
  // Full width, so content that fills the cell (i.e. a progress bar) still does. The subtext follows the cell's `textAlign`.
  return (
    <div css={Css.df.fdc.w100.mw0.$}>
      <div css={Css.df.w100.mw0.jc(alignmentToJustify[alignment]).$}>{content}</div>
      <div
        css={Css.xs.color(Tokens.OnSurfaceMuted).mw0.maxw100.if(fixed).truncate.else.ovwa.$}
        title={fixed && typeof subText === "string" ? subText : undefined}
      >
        {subText}
      </div>
    </div>
  );
}

export function isGridCellContent(content: ReactNode | GridCellContent): content is GridCellContent {
  return typeof content === "object" && !!content && "content" in content;
}

const emptyValues = ["", null, undefined] as any[];

function isContentEmpty(content: ReactNode): boolean {
  return emptyValues.includes(content);
}

export type DragData<R extends Kinded> = {
  rowRenderRef: React.RefObject<HTMLTableRowElement | null>;
  onDragStart?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDrop?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragEnter?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (row: GridDataRow<R>, event: React.DragEvent<HTMLElement>) => void;
};

/** Return the content for a given column def applied to a given row. */
export function applyRowFn<R extends Kinded>(
  column: GridColumnWithId<R>,
  row: GridDataRow<R>,
  api: GridRowApi<R>,
  level: number,
  expanded: boolean,
  dragData?: DragData<R>,
): ReactNode | GridCellContent {
  // Usually this is a function to apply against the row, but sometimes it's a hard-coded value, i.e. for headers
  const maybeContent = column[row.kind];
  if (typeof maybeContent === "function") {
    // Auto-destructure data
    return (maybeContent as Function)((row as any)["data"], { row: row as any, api, level, expanded, dragData });
  } else {
    return maybeContent;
  }
}

export const ASC = "ASC" as const;
export const DESC = "DESC" as const;
export const emptyCell: GridCellContent = { content: () => <></>, value: "" };

export function getFirstOrLastCellCss<R extends Kinded>(
  style: GridStyle,
  columnIndex: number,
  columns: GridColumnWithId<R>[],
  colspan: number = 1,
): Properties {
  return {
    ...(columnIndex === 0 ? style.firstCellCss : {}),
    ...(columnIndex + colspan >= columns.length ? style.lastCellCss : {}),
  };
}

export function getColumnBorderCss(border: GridColumnBorder | undefined, style: GridStyle): Properties {
  if (!border) return {};
  return {
    ...(border === "left" ? Css.bl.$ : Css.br.$),
    ...style.borderStyle,
  };
}

/** A heuristic to detect the result of `React.createElement` / i.e. JSX. */
export function isJSX(content: any): boolean {
  return typeof content === "object" && content && "type" in content && "props" in content;
}

const alignmentToJustify: Record<GridCellAlignment, Properties["justifyContent"]> = {
  left: "flex-start",
  center: "center",
  right: "flex-end",
};
const alignmentToTextAlign: Record<GridCellAlignment, Properties["textAlign"]> = {
  left: "left",
  center: "center",
  right: "right",
};

export function getAlignment<R extends Kinded>(
  column: GridColumnWithId<R>,
  maybeContent: ReactNode | GridCellContent,
): GridCellAlignment {
  return (isGridCellContent(maybeContent) && maybeContent.alignment) || column.align || "left";
}

// For alignment, use: 1) cell def, else 2) column def, else 3) left.
export function getJustification<R extends Kinded>(
  column: GridColumnWithId<R>,
  maybeContent: ReactNode | GridCellContent,
  as: RenderAs,
  alignment: GridCellAlignment,
) {
  // Always apply text alignment.
  const textAlign = Css.add("textAlign", alignmentToTextAlign[alignment]).$;
  if (as === "table") {
    return textAlign;
  }
  return { ...Css.jc(alignmentToJustify[alignment]).$, ...textAlign };
}

/** Look at a row and get its filter value. */
function filterValue(value: ReactNode | GridCellContent): any {
  let maybeFn: any = value;
  if (value && typeof value === "object") {
    if ("value" in value) {
      maybeFn = value.value;
    } else if ("content" in value) {
      maybeFn = value.content;
    }
  }
  // Watch for functions that need to read from a potentially-changing proxy
  if (maybeFn instanceof Function) {
    return maybeFn();
  }
  return maybeFn;
}

/** A search term can match any line of a split cell. */
export function matchesFilter(maybeContent: ReactNode | GridCellContent, filter: string): boolean {
  if (matchesLine(maybeContent, filter)) return true;
  return isGridCellContent(maybeContent) && !!maybeContent.extraLines?.some((line) => matchesLine(line, filter));
}

function matchesLine(maybeContent: ReactNode | GridCellContent, filter: string): boolean {
  const value = filterValue(maybeContent);
  if (typeof value === "string") {
    return value.toLowerCase().includes(filter.toLowerCase());
  } else if (typeof value === "number") {
    return Number(filter) === value;
  }
  return false;
}

export const HEADER = "header";
export const TOTALS = "totals";
/** Tables with expandable columns get an extra header. */
export const EXPANDABLE_HEADER = "expandableHeader";
/** Tables with static column groups get a header row above `header`. */
export const GROUP_HEADER = "groupHeader";
export const KEPT_GROUP = "keptGroup";
export const reservedRowKinds = [HEADER, TOTALS, EXPANDABLE_HEADER, GROUP_HEADER, KEPT_GROUP];

/** Loads an array from sessionStorage, if it exists, or `undefined`. */
export function loadArrayOrUndefined(key: string) {
  try {
    const ids = sessionStorage.getItem(key);
    return ids ? JSON.parse(ids) : undefined;
  } catch (e) {
    // If the stored value is invalid JSON (e.g., the string "undefined"), remove it
    sessionStorage.removeItem(key);
    return undefined;
  }
}

export function insertAtIndex<T>(array: Array<T>, element: T, index: number): Array<T> {
  return [...array.slice(0, index), element, ...array.slice(index, array.length)];
}

export function isCursorBelowMidpoint(target: HTMLElement, clientY: number) {
  const style = window.getComputedStyle(target);
  const rect = target.getBoundingClientRect();

  const pt = parseFloat(style.getPropertyValue("padding-top"));
  const pb = parseFloat(style.getPropertyValue("padding-bottom"));

  return clientY > rect.top + pt + (rect.height - pb) / 2;
}

export function recursivelyGetContainingRow<R extends Kinded>(
  rowId: string,
  rowArray: GridDataRow<R>[],
  parent?: GridDataRow<R>,
): { array: GridDataRow<R>[]; parent: GridDataRow<R> | undefined } | undefined {
  if (rowArray.some((row) => row.id === rowId)) {
    return { array: rowArray, parent };
  }

  for (let i = 0; i < rowArray.length; i++) {
    if (!rowArray[i].children) {
      continue;
    }

    const result = recursivelyGetContainingRow(rowId, rowArray[i].children!, rowArray[i]);
    if (result) {
      return result;
    }
  }

  return undefined;
}

/** Size the measuring element to `columnMeasureWidth`, or to the table itself when that is unset. */
export function getTableRefWidthStyles(isVirtual: boolean, columnMeasureWidth?: string) {
  // Stay at the given width so a wide table cannot stretch the measurement it is based on.
  if (columnMeasureWidth) return Css.w(columnMeasureWidth).mw0.$;
  // Nested scrolling virtual tables reserve space for Virtuoso / ScrollableParent vertical scrollbars.
  if (isVirtual) return Css.w("calc(100% - 20px)").$;
  return Css.w100.$;
}
