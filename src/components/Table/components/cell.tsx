import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { CardSlot } from "src/components/Table/cardSlots";
import type { GridTableApi } from "src/components/Table/GridTableApi";
import type { RowStyle } from "src/components/Table/TableStyles";
import type { GridCellAlignment, GridColumnWithId, Kinded, MaybeFn, RenderAs } from "src/components/Table/types";
import { Css, type Properties, type Typography } from "src/Css";
import { navLink } from "src/css/CssReset";
import type { Temporal } from "temporal-polyfill";

export type GridCellValue =
  number | string | Date | boolean | Temporal.PlainDate | Temporal.ZonedDateTime | null | undefined;

/**
 * Allows a cell to be more than just a RectNode, i.e. declare its alignment or
 * primitive value for filtering and sorting.
 *
 * For a given column, the `GridColumn` can either return a static `GridCellContent`, or
 * more likely use a function that returns a per-column/per-row `GridCellContent` that defines
 * the value (and it's misc alignment/css/etc) for this specific cell.
 */
export type GridCellContent = {
  /** The JSX content of the cell. Virtual tables that client-side sort should use a function to avoid perf overhead. */
  content: MaybeFn<ReactNode>;
  /** Optional card-view payload. List rendering ignores this field. */
  cardSlot?: CardSlot;
  alignment?: GridCellAlignment;
  /** Allow value to be a function in case it's a dynamic value i.e. reading from an inline-edited proxy. */
  value?: MaybeFn<GridCellValue>;
  /** The value to use specifically for sorting (i.e. if `value` is used for filtering); defaults to `value`. */
  sortValue?: MaybeFn<GridCellValue>;
  colspan?: number;
  typeScale?: Typography;
  /** Allows the cell to stay in place when the user scrolls horizontally, i.e. frozen columns. */
  sticky?: "left" | "right";
  /**
   * If provided, content of the cell will be wrapped within a <button /> or <a /> tag depending on if the value is a function or a string.
   *
   * The cell is then left out of the row's `rowLink` / `onClick` wrapper, so links don't nest.
   */
  onClick?: VoidFunction | string;
  /**
   * Leaves this cell out of the row's `rowLink` / `onClick`, while the column's other cells keep it.
   *
   * Use it for a cell with its own controls (i.e. a field) in an otherwise clickable column.
   */
  wrapAction?: false;
  /** Custom css to apply directly to this cell, i.e. cell-specific borders. */
  css?: Properties;
  /** Tooltip to add to a cell */
  tooltip?: ReactNode;
  /** A second line of smaller, muted text under the cell's content. Hidden when the content is empty. */
  subText?: ReactNode;
  /** Set by `fieldCell`. Flexible body rows use 4px vertical padding. */
  field?: true;
  /** Styles the cell's text with the AI treatment (`Tokens.AiFieldFg`, semibold), e.g. for text cells in a `GridDataRow.aiMode` row. */
  aiMode?: boolean;
};

/** The options every cell builder (`textCell`, `numberCell`, etc.) passes straight through to its `GridCellContent`. */
export type CellBuilderOpts = Pick<
  GridCellContent,
  "tooltip" | "subText" | "sticky" | "colspan" | "css" | "aiMode" | "cardSlot"
>;

/** Marks a cell as hosting a field. Flexible rows use 4px vertical padding so the field lines up with text cells. */
export function fieldCell(cell: ReactNode | Omit<GridCellContent, "field">): GridCellContent {
  if (typeof cell === "object" && cell !== null && "content" in cell) {
    return { ...cell, field: true };
  }
  return { content: cell, field: true };
}

/** Allows rendering a specific cell. */
export type RenderCellFn<R extends Kinded> = (
  idx: number,
  css: Properties,
  content: ReactNode,
  row: R,
  rowStyle: RowStyle<R> | undefined,
  classNames: string | undefined,
  onClick: VoidFunction | undefined,
  tooltip: ReactNode | undefined,
) => ReactNode;

/** Renders our default cell element, i.e. if no row links and no custom renderCell are used. */
export const defaultRenderFn: (as: RenderAs, colSpan: number) => RenderCellFn<any> =
  (as: RenderAs, colSpan) => (key, css, content, row, rowStyle, classNames: string | undefined, onClick, tooltip) => {
    const Cell = as === "table" ? "td" : "div";
    return (
      <Cell
        key={key}
        css={{ ...css, ...Css.cursor("default").$ }}
        className={classNames}
        onClick={onClick}
        {...(as === "table" && { colSpan })}
      >
        {content}
      </Cell>
    );
  };

/** Puts the collapse toggle and select checkbox in front of the cell content, and follows that cell's alignment. */
export function withRowControls(
  content: ReactNode,
  controls: ReactNode[],
  alignment: GridCellAlignment,
  rowLink?: string,
): ReactNode {
  if (controls.length === 0) return content;
  const justify = alignment === "center" ? "center" : alignment === "right" ? "flex-end" : "flex-start";
  const body = rowLink ? (
    <Link to={rowLink} css={Css.tdn.color("unset").df.aifs.mw0.fs1.$} className={navLink}>
      {content}
    </Link>
  ) : (
    <span css={Css.df.aifs.mw0.fs1.$}>{content}</span>
  );
  return (
    <div css={Css.df.aifs.gap1.w100.mw0.jc(justify).$}>
      {controls}
      {body}
    </div>
  );
}

/**
 * Sets up the `GridContext` so that header cells can access the current sort settings.
 * Used for the Header, Totals, and Expanded Header row's cells.
 * */
export function headerRenderFn<R extends Kinded>(
  column: GridColumnWithId<R>,
  as: RenderAs,
  colSpan: number,
): RenderCellFn<any> {
  return (key, css, content, row, rowStyle, classNames: string | undefined, onClick, tooltip) => {
    const Cell = as === "table" ? "th" : "div";
    return (
      <Cell key={key} css={{ ...css }} className={classNames} {...(as === "table" && { colSpan })}>
        {content}
      </Cell>
    );
  };
}

/** Renders a cell element when a row link is in play. */
export const rowLinkRenderFn: (as: RenderAs, colSpan: number) => RenderCellFn<any> =
  (as: RenderAs, colSpan) => (key, css, content, row, rowStyle, classNames: string | undefined, onClick, tooltip) => {
    const to = rowStyle!.rowLink!(row);
    if (as === "table") {
      return (
        <td key={key} css={{ ...css }} className={classNames} colSpan={colSpan}>
          <Link to={to} css={Css.tdn.color("unset").db.$} className={navLink}>
            {content}
          </Link>
        </td>
      );
    }
    return (
      <Link key={key} to={to} css={{ ...Css.tdn.color("unset").$, ...css }} className={`${navLink} ${classNames}`}>
        {content}
      </Link>
    );
  };

/** Renders a cell that will fire the RowStyle.onClick. */
export const rowClickRenderFn: (as: RenderAs, api: GridTableApi<any>, colSpan: number) => RenderCellFn<any> =
  (as: RenderAs, api: GridTableApi<any>, colSpan) =>
  (key, css, content, row, rowStyle, classNames: string | undefined, onClick, tooltip) => {
    const Cell = as === "table" ? "td" : "div";
    return (
      <Cell
        key={key}
        css={{ ...css }}
        className={classNames}
        onClick={(e) => {
          rowStyle!.onClick!(row, api);
          onClick && onClick();
        }}
        {...(as === "table" && { colSpan })}
      >
        {content}
      </Cell>
    );
  };
