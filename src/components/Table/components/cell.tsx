import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { CardSlot } from "src/components/Table/cardSlots";
import type { GridCellAlignment, MaybeFn, RenderAs } from "src/components/Table/types";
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
  /** Lines after the first body cell. An empty array marks a one-line split; shared cells omit it. */
  extraLines?: readonly GridCellContent[];
  typeScale?: Typography;
  /** Allows the cell to stay in place when the user scrolls horizontally, i.e. frozen columns. */
  sticky?: "left" | "right";
  /**
   * If provided, content of the cell will be wrapped within a <button /> or <a /> tag depending on if the value is a function or a string.
   *
   * The cell is then left out of the row's `onClick` wrapper, so links don't nest.
   */
  onClick?: VoidFunction | string;
  /**
   * Leaves this cell out of the row's `onClick`, while the column's other cells keep it.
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

/**
 * Stacks a nonempty list of cells in one record.
 *
 * Split columns in the same row must have the same line count.
 * Filtering searches every line. The first cell determines sorting, CSV export, sticky position and colspan.
 */
export function splitCell(cells: readonly GridCellContent[]): GridCellContent {
  const [first, ...extraLines] = cells;
  if (!first) throw new Error("splitCell expects at least one cell");
  return { ...first, extraLines };
}

/** Marks a cell as hosting a field. Flexible rows use 4px vertical padding so the field lines up with text cells. */
export function fieldCell(cell: ReactNode | Omit<GridCellContent, "field">): GridCellContent {
  if (typeof cell === "object" && cell !== null && "content" in cell) {
    return { ...cell, field: true };
  }
  return { content: cell, field: true };
}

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

export type CellElementProps = {
  key: number;
  as: RenderAs;
  /** Header, totals, and expandable/group header cells render as `th` and ignore clicks. */
  head: boolean;
  colSpan: number;
  rowSpan?: number;
  css: Properties;
  content: ReactNode;
  /** The row's link. The whole cell becomes the link. */
  link?: string;
  /** The row's `onClick`. Fires before the cell's own `onClick`. */
  onRowClick?: VoidFunction;
  onClick?: VoidFunction;
};

/** Renders the element for one cell of a row. A plain function, not a component, so each cell stays a single element. */
export function renderCellElement(props: CellElementProps): ReactNode {
  const { key, as, head, colSpan, css, content, link, onRowClick, onClick } = props;
  const tableProps = as === "table" ? { colSpan, rowSpan: props.rowSpan } : {};
  if (link) {
    return as === "table" ? (
      <td key={key} css={css} {...tableProps}>
        <Link to={link} css={Css.tdn.color("unset").db.$} className={navLink}>
          {content}
        </Link>
      </td>
    ) : (
      <Link key={key} to={link} css={{ ...Css.tdn.color("unset").$, ...css }} className={navLink}>
        {content}
      </Link>
    );
  }
  const Cell = as === "table" ? (head ? "th" : "td") : "div";
  if (head) {
    return (
      <Cell key={key} css={css} {...tableProps}>
        {content}
      </Cell>
    );
  }
  if (onRowClick) {
    return (
      <Cell
        key={key}
        css={css}
        onClick={() => {
          onRowClick();
          onClick?.();
        }}
        {...tableProps}
      >
        {content}
      </Cell>
    );
  }
  return (
    <Cell key={key} css={{ ...css, ...Css.cursor("default").$ }} onClick={onClick} {...tableProps}>
      {content}
    </Cell>
  );
}
