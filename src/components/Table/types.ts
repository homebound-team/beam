import type { ReactNode } from "react";
import type { BeamColor } from "src/colors";
import type { IconProps } from "src/components/Icon";
import type { GridCellContent } from "src/components/Table/components/cell";
import type { GridRowKind } from "src/components/Table/components/Row";
import type { GridRowApi, GridTableApi } from "src/components/Table/GridTableApi";
import type { Margin, Xss } from "src/Css";

export type Kinded = { kind: string };
export type GridTableXss = Xss<Margin>;
export type RenderAs = "div" | "table" | "virtual" | "card";
export type Direction = "ASC" | "DESC";

export type MaybeFn<T> = T | (() => T);
export type GridCellAlignment = "left" | "right" | "center";
export type GridColumnBorder = "left" | "right";

export type GridTableScrollToRowOptions = {
  behavior?: "auto" | "smooth";
  /** How to position the row in the viewport */
  align?: "start" | "center" | "end";
};

export type GridTableScrollOptions =
  | number
  | ({
      /** The index of the row to scroll to */
      index: number;
    } & GridTableScrollToRowOptions);

/**
 * Given an ADT of type T, performs a look up and returns the type of kind K.
 *
 * See https://stackoverflow.com/a/50125960/355031
 */
export type DiscriminateUnion<T, K extends keyof T, V extends T[K]> = T extends Record<K, V> ? T : never;

/**
 * Defines how a single column will render each given row `kind` in `R`.
 *
 * The `S` generic is either:
 *
 * - For server-side sorting, it's the sortKey to pass back to the server to
 * request "sort by this column".
 *
 * - For client-side sorting, it's type `number`, to represent the current
 * column being sorted, in which case we use the GridCellContent.value.
 */
export type GridColumn<R extends Kinded> = {
  /** Require a render function for each row `kind`. */
  [K in R["kind"]]:
    | string // static data, i.e. `firstNameColumn = { header: "First Name" }`
    | GridCellContent // static-ish cell, i.e. `firstNameColumn = { header: { content: ... } }`
    // Functions for dynamic data, i.e. `firstNameColumn = { header: (data) => data.firstName }`
    | (DiscriminateUnion<R, "kind", K> extends { data: infer D }
        ? (
            data: D,
            opts: { row: GridRowKind<R, K>; api: GridRowApi<R>; level: number; expanded: boolean },
          ) => ReactNode | GridCellContent
        : (
            data: undefined,
            opts: { row: GridRowKind<R, K>; api: GridRowApi<R>; level: number; expanded: boolean },
          ) => ReactNode | GridCellContent);
} & {
  /**
   * The column's width.
   * - Only px, percentage, or fr units are supported, due to each GridRow acting as an independent table. This ensures consistent alignment between rows.
   * - Numbers are treated as `fr` units
   * - The default value is `1fr`
   */
  w?: number | string;
  /** Represents the width the column will get when expanded. This prop is treated the same as the `GridColumn.w` prop.
   *  Example: Collapsed state shows number of books. Expanded state shows titles of books.
   */
  expandedWidth?: number | string;
  /** The minimum width the column can shrink to. This must be defined in pixels */
  mw?: string;
  /** The column's default alignment for each cell. */
  align?: GridCellAlignment;
  /** Whether the column can be sorted (if client-side sorting). Defaults to true if sorting client-side. */
  clientSideSort?: boolean;
  /** This column's sort by value (if server-side sorting). */
  serverSideSortKey?: string;
  /** Allows the column to stay in place when the user scrolls horizontally */
  sticky?: "left" | "right";
  /** Draws a border on this column's left or right edge for every rendered cell. */
  border?: GridColumnBorder;
  /** Prevent column from supporting the row's `onClick` in order to avoid nested interactivity. Defaults to true */
  wrapAction?: false;
  /** Used as a signal to defer adding the row's level indentation styling */
  isAction?: true;
  /** Marks every body cell in this column as hosting a field. */
  isField?: true;
  /** Injected layout gutter column; excluded from content-column behavior (indent, resize, CSV). */
  isLayoutGutter?: true;
  /**
   * Stable identifier for sorting, column visibility (and its storage), resizing and cell ids.
   *
   * Defaults to `beamColumn_<index>`. In a GridTableLayout with Edit Columns, it defaults to `camelCase(name)`
   * instead, i.e. "Plan Code" -> `planCode`. Set it when the id must survive a header rename.
   */
  id?: string;
  /** Plain-text label for the column, used by the Edit Columns button. Defaults to `header` when that's a string. */
  name?: string;
  /** Flag that will allow to know which columns are hide-able */
  canHide?: boolean;
  /** Flag that will allow hide-able columns to be hidden on initial load */
  initHidden?: boolean;
  /** A list of columns that should only be shown when this column is "expanded" */
  expandColumns?: GridColumn<R>[] | (() => Promise<GridColumn<R>[]>);
  /** Determines whether the group should initially be expanded on load of the table */
  initExpanded?: boolean;
  /** Determines whether this column should be hidden when expanded (only the 'expandColumns' would show) */
  hideOnExpand?: boolean;
  /** Determines whether a column is csv-only or web-only. */
  showIn?: "csv" | "web";
  /** Shared id for consecutive leaves that render as one group-header cell. Set by `groupColumns`. */
  groupId?: string;
  /** Label shown over the visible leaves of a `groupId`. Set by `groupColumns`. */
  groupLabel?: string;
  /** Background for every cell in this column, including the group and column headers. */
  bgColor?: BeamColor;
  /**
   * Info icon on the `header` row and in Edit Columns.
   * A node is a hover tooltip; a function runs on click. A header cell's own `tooltip` wins.
   */
  tooltip?: ReactNode | VoidFunction;
};

/** How a row is pinned: "self" when it's pinned itself, "parent" when it shows with a pinned parent. */
export type PinnedState = "self" | "parent";

/** An icon action in a `rowActionsColumn`. */
export type GridRowAction = {
  icon: IconProps["icon"];
  /** The icon's aria label and tooltip, and the item's text once it moves into the "overflow" menu. */
  label: string;
  onClick: VoidFunction | string;
  /** A ReactNode is shown as the disabled reason. */
  disabled?: boolean | ReactNode;
  /** Shows the item in red once it moves into the "overflow" menu. */
  destructive?: boolean;
  /** Always goes in the "overflow" menu, whatever its order, unless it would be the menu's only action. */
  overflowOnly?: boolean;
};

/**
 * An icon in a `rowActionsColumn` that opens its own menu of actions, i.e. a "+" that adds one of several kinds of item.
 *
 * It's always an icon, never moved into the "overflow" menu (which doesn't support submenus yet), and takes one of
 * the column's button slots, so fewer regular actions show as icons next to it. So a row can draw more buttons than
 * the column fits (i.e. this, the pin, and the "overflow" menu on phone-sized screens, which have room for only 2),
 * and the extra buttons overflow the cell. Design is expected to avoid that for now.
 */
export type GridRowMenuAction = {
  icon: IconProps["icon"];
  /** The icon's aria label and tooltip. */
  label: string;
  /** The menu's items. */
  actions: Omit<GridRowAction, "overflowOnly">[];
};

/** What a `rowActionsColumn` draws for a row. */
export type GridRowActionsConfig = {
  /**
   * Up to 3 buttons show (the pin and the "overflow" menu included); only the pin and menu on phone-sized screens.
   * The menu never holds just one action: a lone leftover action shows as an icon in the menu's place.
   * A `GridRowMenuAction` always shows as an icon, in its listed order.
   */
  actions?: (GridRowAction | GridRowMenuAction)[];
};

/**
 * The argument to `rowActionsColumn`: a `GridRowActionsConfig` for each row `kind`, static or computed from the row.
 * Kinds that aren't listed get an empty cell. Reserved kinds (header, totals, etc.) always do.
 */
export type RowActionsColumnDef<R extends Kinded> = {
  [K in R["kind"]]?:
    | GridRowActionsConfig
    | (DiscriminateUnion<R, "kind", K> extends { data: infer D }
        ? (data: D, opts: { row: GridRowKind<R, K>; api: GridTableApi<R> }) => GridRowActionsConfig
        : (data: undefined, opts: { row: GridRowKind<R, K>; api: GridTableApi<R> }) => GridRowActionsConfig);
} & Pick<GridColumn<R>, "w"> & {
    /**
     * Shows a pin toggle, always as an icon just before the "overflow" menu: on every row with `true`, or only on
     * rows of the listed kinds. Makes the column sticky, so the pin stays in reach.
     */
    pinnable?: boolean | R["kind"][];
    /** Sticks the column to the right. Always on when `pinnable` is set. */
    sticky?: boolean;
  };

/**
 * The argument to `dragHandleColumn`: whether each row `kind` can be dragged, static or computed from the row.
 * Kinds that aren't listed default to draggable. Reserved kinds (header, totals, etc.) are never draggable.
 */
export type DragHandleColumnDef<R extends Kinded> = {
  [K in R["kind"]]?:
    | boolean
    | (DiscriminateUnion<R, "kind", K> extends { data: infer D }
        ? (data: D, opts: { row: GridRowKind<R, K>; api: GridTableApi<R> }) => boolean
        : (data: undefined, opts: { row: GridRowKind<R, K>; api: GridTableApi<R> }) => boolean);
} & Pick<GridColumn<R>, "sticky">;

/**
 * Adds an `id` to `GridColumn`, for use in storage/APIs.
 *
 * Ideally we'd require this on `GridColumn` itself, but that would be
 * a large breaking change for a lot of tables that don't need column ids.
 */
export type GridColumnWithId<R extends Kinded> = GridColumn<R> & {
  id: string;
  expandColumns?: GridColumnWithId<R>[] | (() => Promise<GridColumn<R>[]>);
};

export const nonKindGridColumnKeys = [
  "w",
  "mw",
  "align",
  "serverSideSortKey",
  "clientSideSort",
  "sticky",
  "border",
  "wrapAction",
  "isAction",
  "isField",
  "isLayoutGutter",
  "id",
  "canHide",
  "initHidden",
  "expandColumns",
  "initExpanded",
  "hideOnExpand",
  "showIn",
  "tooltip",
  "groupId",
  "groupLabel",
  "bgColor",
];

/**
 * Used to indicate where to fixed-sort the DataRow within its group, and whether it should be filtered
 * or always visible — setting `filter` to `true` will hide this row if it doesn't match the search term.
 */
export type FixedSort = { at: "first" | "last"; filter?: boolean };

// Use IfAny so that GridDataRow<any> doesn't devolve into any
export type IfAny<T, Y, N> = 0 extends 1 & T ? Y : N;

export type InfiniteScroll = {
  /** will be called when the user scrolls to the end of the list with the last item index as an argument. Return a promise to automatically show a loading spinner.  */
  onEndReached: (index: number) => void | Promise<void>;
  /** The number of pixels from the bottom of the list to eagerly trigger `onEndReached`. The default is 500px. */
  endOffsetPx?: number;
};
