import type { ReactNode } from "react";
import type { BeamColor } from "src/colors";
import type { PresentationContextProps, PresentationFieldProps } from "src/components/PresentationContext";
import type { DiscriminateUnion, GridChangeState, Kinded } from "src/components/Table/types";
import { Css, maybeCssVar, Palette, type Properties, Tokens, type Typography } from "src/Css";
import { safeKeys } from "src/utils/helpers";

/**
 * The default fills for `GridChangeState`, matching what internal-frontend's draft/version tables painted by hand.
 *
 * Change-state fills have no semantic token yet, so they use the palette until design adds one. `changeCss` falls back
 * to these, so custom `GridStyle`s get them too.
 */
const defaultChangeCss: Record<GridChangeState, Properties> = {
  added: Css.bgYellow50.$,
  changed: Css.bgYellow50.$,
  removed: Css.bgGray50.color(Palette.Gray500).tdlt.$,
};

/** The cell css for a change state: the style's own field, else the default. */
export function changeCss(style: GridStyle, state: GridChangeState): Properties {
  const custom = state === "added" ? style.addedCss : state === "changed" ? style.changedCss : style.removedCss;
  return custom ?? defaultChangeCss[state];
}

const insetSeparator = `inset 0 -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`;
const insetSeparatorCorner = `inset -1px -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`;

/** Completely static look & feel, i.e. nothing that is based on row kinds/content. */
export type GridStyle = {
  /** Applied to the base div element. */
  rootCss?: Properties;
  /** Extra bottom padding for the virtual-table footer loader/spacer, in pixels. */
  virtualFooterPaddingBottomPx?: number;
  /**
   * Applied as the base body-row cell styling (commonly used for row separators).
   * This is applied to body rows broadly (including the last body row); use
   * `lastRowCellCss`/`lastRowCss` to adjust/cancel any final-row treatment.
   */
  betweenRowsCss?: Properties;
  /** Applied on the last row of the table, typically to override/cancel `betweenRowsCss`. */
  lastRowCss?: Properties;
  /** Applied on the first row of the table (could be the Header or Totals row). */
  firstRowCss?: Properties;
  /** Applied to every non-header row of the table */
  nonHeaderRowCss?: Properties;
  /** Applied to the first body row, i.e. if you want to cancel out `betweenRowsCss`. */
  firstBodyRowCss?: Properties;
  /** Applied to all cell divs (via a selector off the base div). */
  cellCss?: Properties;
  /**
   * Applied to the header row divs.
   *
   * NOTE `as=virtual`: When using a virtual table with the goal of adding space
   * between the header and the first row use `firstBodyRowCss` with a
   * margin-top instead. Using `headerCellCss` will not work since the header
   * rows are wrapper with Chrome rows.
   */
  headerCellCss?: Properties;
  /** Applied to 'kind: "totals"' cells */
  totalsCellCss?: Properties;
  /** Applied to 'kind: "expandableHeader"' cells */
  expandableHeaderCss?: Properties;
  /** Applied to expandable header cells that are not the last table column. */
  expandableHeaderNonLastColumnCss?: Properties;
  /** Applied to 'kind: "groupHeader"' cells. No bottom border; the outer left and right borders stay. */
  groupHeaderCss?: Properties;
  /** Applied to the first cell of all rows, i.e. for table-wide padding or left-side borders. */
  firstCellCss?: Properties;
  /** Applied to the last cell of all rows, i.e. for table-wide padding or right-side borders. */
  lastCellCss?: Properties;
  /** Applied to any column that opts into `GridColumn.border`. */
  borderStyle?: Properties;
  /** Applied to every cell in the first table-head row (groupHeader/expandableHeader/header/totals). */
  firstRowCellCss?: Properties;
  /** Applied to the first cell in the first table-head row. */
  firstRowFirstCellCss?: Properties;
  /** Applied to the last cell in the first table-head row. */
  firstRowLastCellCss?: Properties;
  /** Applied to every cell in the last table-body row. */
  lastRowCellCss?: Properties;
  /** Applied to the first cell in the last table-body row. */
  lastRowFirstCellCss?: Properties;
  /** Applied to the last cell in the last table-body row. */
  lastRowLastCellCss?: Properties;
  /** Applied if there is a fallback/overflow message showing. */
  firstRowMessageCss?: Properties;
  /** Applied on hover if a row has an `onClick` set. */
  rowHoverColor?: BeamColor | "none";
  /** Default content to put into an empty cell */
  emptyCell?: ReactNode;
  presentationSettings?: Pick<PresentationFieldProps, "borderless" | "borderOnHover" | "typeScale"> &
    Pick<PresentationContextProps, "wrap">;
  /** Minimum table width in pixels. Used when calculating columns sizes */
  minWidthPx?: number;
  /** Css to apply at each level of a parent/child nested table. */
  levels?:
    | Record<
        number,
        {
          /** Number of pixels to indent the row. This value will be subtracted from the "first content column" width. First content column is the first column that is not an 'action' column (i.e. non-checkbox or non-collapse button column) */
          rowIndent?: number;
          cellCss?: Properties;
          firstContentColumn?: Properties;
        }
      >
    | ((level: number) => { rowIndent?: number; cellCss?: Properties; firstContentColumn?: Properties });
  /** Allows for customization of the background color used to denote an "active" row */
  activeBgColor?: BeamColor;
  /** Resolved `columnStriping` color. */
  columnStripeColor?: BeamColor;
  /** Defines styles for the group row which holds the selected rows that have been filtered out */
  keptGroupRowCss?: Properties;
  /** Defines styles for the last row `keptGroup` to provide separation from the rest of the table */
  keptLastRowCss?: Properties;
  /** Applied to every cell of a runtime-pinned row — the blue highlight for the pinned section. */
  pinnedRowCss?: Properties;
  /** Vertical padding for `fieldCell`s. Set on flexible rows so a compact field lines up with text cells. */
  fieldCellCss?: Properties;
  /** Cells of a `GridDataRow.change: "added"` row, or a `GridCellContent.change: "added"` cell. Defaults to `defaultChangeCss`. */
  addedCss?: Properties;
  /** Cells of a `GridDataRow.change: "changed"` row, or a `GridCellContent.change: "changed"` cell. Defaults to `defaultChangeCss`. */
  changedCss?: Properties;
  /** Cells of a `GridDataRow.change: "removed"` row, or a `GridCellContent.change: "removed"` cell. Defaults to `defaultChangeCss`. */
  removedCss?: Properties;
};

// If adding a new `GridStyleDef`, ensure if it added to the `defKeys` in the `resolveStyles` function below
export type GridStyleDef = {
  /** Changes the height of the rows when `rowHeight: fixed` to provide more space between rows for input fields. */
  inlineEditing?: boolean;
  /** Adds styling for grouped rows */
  grouped?: boolean;
  /** 'fixed' height rows do not allow text to wrap. 'flexible' allows for wrapping. Defaults to `flexible` */
  rowHeight?: "fixed" | "flexible";
  /** Enables cells Highlight and hover */
  cellHighlight?: boolean;
  /** Applies a white background to the whole table, including header and group rows. */
  allWhite?: boolean;
  /**
   * Which outer table borders to draw. `"all"` borders the whole table, `"top"` only the first head row.
   * `true` / `false` are shorthand for `"all"` / `"none"`. Defaults to `"none"`.
   */
  bordered?: boolean | "all" | "top" | "none";
  /** Whether to show a hover effect on clickable rows (those with an `onClick`). Defaults to true */
  rowHover?: boolean;
  /** Vertical alignment of body cell content (not headers). Defaults to `top` for flexible rows and `center` for fixed rows. */
  vAlign?: "top" | "center" | "bottom";
  /** Defines the Typography for the table body's cells (not the header). This only applies to rows that are not nested/grouped */
  cellTypography?: Typography;
  /** Defines if the table should highlight the row on hover. Defaults to true */
  highlightOnHover?: boolean;
  /** Rounds the top corners of the first head-row cells. Defaults to true */
  roundedHeader?: boolean;
  /**
   * Zebra on the 2nd, 4th, 6th… content column. A leading group is striped only when a content column precedes it.
   * Select, collapse, and gutter columns are skipped. A column `bgColor` wins.
   */
  columnStriping?: BeamColor;
};

// Returns a "blessed" style of GridTable
function memoizedTableStyles() {
  const cache: Record<string, GridStyle> = {};
  return (props: GridStyleDef = {}) => {
    const {
      inlineEditing = false,
      grouped = false,
      rowHeight = "flexible",
      cellHighlight = false,
      allWhite = false,
      bordered = false,
      vAlign = rowHeight === "fixed" ? "center" : "top",
      cellTypography = "xs" as const,
      highlightOnHover = true,
      roundedHeader = true,
      columnStriping,
    } = props;

    const key = safeKeys(props)
      .sort()
      .map((k) => `${k}_${props[k]}`)
      .join("|");

    if (!cache[key]) {
      const borderAll = bordered === true || bordered === "all";
      const borderTop = borderAll || bordered === "top";
      const alignItems = vAlign === "center" ? "center" : vAlign === "top" ? "flex-start" : "flex-end";
      const groupedLevels = {
        0: {
          cellCss: {
            ...Css.xsSb.mhPx(56).color(Tokens.OnSurfaceMuted).bgColor(Tokens.SurfaceHover).boxShadow(insetSeparator).$,
            ...(allWhite && Css.bgColor(Tokens.Surface).$),
          },
          // Hierarchy type and indent are applied per row. All-white group rows keep a primary label color.
          ...(allWhite ? { firstContentColumn: Css.color(Tokens.OnSurface).$ } : {}),
        },
      };
      // Without a collapse column we still indent the first child level (pl3).
      // If there is a collapse column, the 28px hierarchy indent replaces this.
      const defaultLevels = { 1: { firstContentColumn: Css.xs.pl3.$ } };

      cache[key] = {
        emptyCell: "-",
        firstRowMessageCss: {
          ...Css.tac.py3.$,
          ...(allWhite && Css.bgColor(Tokens.Surface).$),
          ...(borderAll && Css.bl.br.bc(Tokens.SurfaceSeparator).$),
        },
        headerCellCss: {
          // We want to support headers having two lines of wrapped text, and could add a `lineClamp2` here, but
          // lineClamp requires `display: webkit-box`, which disables `align-items: center` (requires `display: flex/grid`)
          // Header's will add `lineClamp2` more locally in their renders.
          // Also `unset`-ing the white-space: nowrap defined in `cellCss` below.
          ...Css.color(Tokens.OnSurface).xsSb.bgColor(Tokens.SurfaceSubtle).aic.pxPx(12).whiteSpace("unset").hPx(40).$,
          ...(allWhite && Css.bgColor(Tokens.Surface).$),
        },
        totalsCellCss: Css.color(Tokens.OnSurfaceMuted).bgColor(Tokens.SurfaceHover).xsSb.hPx(totalsRowHeight).pPx(12)
          .$,
        expandableHeaderCss: Css.bgColor(Tokens.Surface)
          .color(Tokens.OnSurface)
          .xsSb.wsn.hPx(expandableHeaderRowHeight)
          .pxPx(12)
          .py0.boxShadow(insetSeparator).$,
        // Draw a 1px divider inside the cell on the right edge and bottom edge.
        // Using `inset` keeps the line inside the cell so it doesn't change layout.
        expandableHeaderNonLastColumnCss: Css.boxShadow(insetSeparatorCorner).$,
        groupHeaderCss: Css.bgColor(Tokens.Surface)
          .color(Tokens.OnSurface)
          .smSb.wsn.h("auto")
          .pxPx(12)
          .ptPx(8)
          .pb0.bsh0.add("borderBottomWidth", "0").$,
        cellCss: {
          ...Css.typography(cellTypography).color(Tokens.OnSurface).ai(alignItems).pxPx(12).boxShadow(insetSeparator).$,
          ...(rowHeight === "flexible" ? Css.pyPx(12).$ : Css.wsnw.hPx(inlineEditing ? 48 : 36).$),
          ...Css.bgColor(Tokens.Surface).if(cellHighlight).onHover.bgColor(Tokens.SurfaceHover).$,
        },
        firstCellCss: borderAll ? Css.bl.bc(Tokens.SurfaceSeparator).$ : undefined,
        lastCellCss: borderAll ? Css.br.bc(Tokens.SurfaceSeparator).$ : undefined,
        borderStyle: Css.bc(Tokens.SurfaceSeparator).$,
        firstRowCellCss: borderTop ? Css.bt.bc(Tokens.SurfaceSeparator).$ : undefined,
        // One corner each. A single column is both the first and last cell, and the shorthand would replace the other side.
        firstRowFirstCellCss: roundedHeader ? Css.add("borderTopLeftRadius", "8px").$ : undefined,
        firstRowLastCellCss: roundedHeader ? Css.add("borderTopRightRadius", "8px").$ : undefined,
        // Keep `betweenRowsCss` on all body rows, but on the final body row
        // remove the inset shadow and, when fully bordered, replace it with a true bottom border.
        lastRowCellCss: borderAll ? Css.bsh0.bb.bc(Tokens.SurfaceSeparator).$ : Css.bsh0.$,
        // Only apply bottom corner radii to the final body-row cells when fully bordered.
        lastRowFirstCellCss: borderAll ? Css.add("borderBottomLeftRadius", "8px").$ : undefined,
        lastRowLastCellCss: borderAll ? Css.add("borderBottomRightRadius", "8px").$ : undefined,
        presentationSettings: {
          borderless: true,
          typeScale: "xs",
          wrap: rowHeight === "flexible",
          borderOnHover: highlightOnHover,
        },
        levels: grouped ? groupedLevels : defaultLevels,
        // Dedicated table-row hover token (neutral); blue selection fills stay palette below.
        rowHoverColor: Tokens.SurfaceHover,
        // Kept-group yellow status fill has no semantic token yet.
        keptGroupRowCss: Css.bgYellow100.color(Tokens.OnSurface).xsSb.df.aic.$,
        keptLastRowCss: Css.boxShadow("inset 0px -14px 8px -11px rgba(63,63,63,.18)").$,
        // Pinned rows keep Blue50 until a selection-surface token exists.
        pinnedRowCss: Css.bgColor(Palette.Blue50).$,
        // A compact field is 8px of its own padding and border; 4px here matches a text cell's 12px inset.
        ...(rowHeight === "flexible" ? { fieldCellCss: Css.pyPx(4).$ } : {}),
        ...(columnStriping ? { columnStripeColor: columnStriping } : {}),
      };
    }

    return cache[key];
  };
}

export const getTableStyles = memoizedTableStyles();

export const totalsRowHeight = 40;
export const expandableHeaderRowHeight = 40;
export const tableRowPrintBreakCss = Css.add("pageBreakAfter", "auto").add("pageBreakInside", "avoid").$;

/**
 * Extra left inset per nested level when the table has a collapse column.
 * Level 0 stays at the cell's 12px padding.
 */
export const hierarchyIndentPx = 28;
/** Horizontal padding on table cells (`pxPx(12)`). Indent is added on top of this. */
const tableCellPaddingXPx = 12;

/** Padding-left for a nested first content cell, or undefined at level 0. */
export function hierarchyIndentPaddingPx(level: number): number | undefined {
  if (level <= 0) return undefined;
  return tableCellPaddingXPx + hierarchyIndentPx * level;
}

/**
 * First-content type and indent for a body row.
 * Top-level rows are small when any top-level row has children, otherwise the cell's default type.
 * Deeper rows are always extra-small. Parents are semibold.
 */
export function hierarchyFirstContentCss(opts: {
  level: number;
  skipIndent: boolean;
  /** True when this row has child rows. */
  hasChildren: boolean;
  /** True when any top-level row has child rows. */
  topLevelHasChildren: boolean;
}): Properties | undefined {
  const { level, skipIndent, hasChildren, topLevelHasChildren } = opts;
  // Indent is only the level. A missing chevron is a spacer in the cell, so the checkbox still lines up.
  const paddingLeft = skipIndent ? undefined : hierarchyIndentPaddingPx(level);
  const typeStyle = hierarchyLevelType(level, hasChildren, topLevelHasChildren);
  if (!typeStyle && paddingLeft === undefined) return undefined;
  return {
    ...(typeStyle ?? {}),
    ...(paddingLeft !== undefined ? Css.plPx(paddingLeft).$ : {}),
  };
}

/** Top-level size depends on whether any top-level row has children. Semibold only when the row itself has children. */
function hierarchyLevelType(level: number, hasChildren: boolean, topLevelHasChildren: boolean): Properties | undefined {
  if (level === 0) return topLevelHasChildren ? (hasChildren ? Css.smSb.$ : Css.sm.$) : undefined;
  return hasChildren ? Css.xsSb.$ : Css.xs.$;
}

/**
 * Vertical padding that centers a 28px row action button on the first line of text.
 * 6px for `xs` text, or 8px for the top level parent rows which use the 'sm' type.
 * Only for flexible row height.
 */
export function hierarchyRowActionsCellCss(opts: {
  level: number;
  /** True when any top-level row has child rows. */
  topLevelHasChildren: boolean;
}): Properties {
  const { level, topLevelHasChildren } = opts;
  return Css.pyPx(level === 0 && topLevelHasChildren ? 8 : 6).$;
}

/** Dims the table still on screen, and blocks clicks on it, while `GridTable.loading` waits on the next query. */
export const loadingTableCss = Css.o50.pen.$;

/** Defines row-specific styling for each given row `kind` in `R` */
export type RowStyles<R extends Kinded> = {
  [P in R["kind"]]?: RowStyle<DiscriminateUnion<R, "kind", P>>;
};

export type RowStyle<R extends Kinded> = {
  /** Applies this css to the wrapper row, i.e. for row-level hovers. */
  rowCss?: Properties | ((row: R) => Properties);
  /** Applies this css to each cell in the row. */
  cellCss?: Properties | ((row: R) => Properties);
};

/** Our original table look & feel/style. */
export const defaultStyle: GridStyle = getTableStyles({});

/** Tightens up the padding of rows, great for rows that have form elements in them. */
export const condensedStyle: GridStyle = {
  ...getTableStyles({ rowHeight: "fixed" }),
  firstRowMessageCss: {
    ...getTableStyles({ rowHeight: "fixed" }).firstRowMessageCss,
    ...Css.xs.color(Tokens.OnSurface).$,
  },
};

/** Renders each row as a card.
 * TODO: Add `cardStyle` option to `getTableStyles` and remove this.
 * */
export const cardStyle: GridStyle = {
  ...defaultStyle,
  betweenRowsCss: {} as Properties,
  nonHeaderRowCss: Css.br4.oh.ba
    .bc(Tokens.TextDisabled)
    .mt2.add("transition", "all 240ms")
    .bshBasic.onHover.bshHover.bc(Tokens.OnSurfaceMuted).$,
  firstRowCss: Css.bl.br.bc(Tokens.SurfaceSeparator).borderRadius("8px 8px 0 0").oh.$,
  cellCss: Css.p2.$,
  // Undo the card look & feel for the header
  headerCellCss: {
    ...defaultStyle.headerCellCss,
    ...Css.p1.m0.xsSb.color(Tokens.OnSurfaceMuted).$,
  },
  rowHoverColor: "none",
  // Cards use their own cell padding; don't inherit flexible-row field padding.
  fieldCellCss: undefined,
  // this will allow having N amount of nested childs without having to define each level margin
  levels: (level) => ({ rowIndent: level > 0 ? 24 * level : undefined }),
};

const gridStyleDefKeysRecord: Record<keyof GridStyleDef, boolean> = {
  inlineEditing: true,
  grouped: true,
  rowHeight: true,
  cellHighlight: true,
  allWhite: true,
  bordered: true,
  rowHover: true,
  vAlign: true,
  cellTypography: true,
  highlightOnHover: true,
  roundedHeader: true,
  columnStriping: true,
};

/** True when `style` is a GridStyleDef (empty or any def key present); otherwise a full GridStyle. */
export function isGridStyleDef(style: GridStyle | GridStyleDef): style is GridStyleDef {
  const keys = safeKeys(style);
  const defKeys = safeKeys(gridStyleDefKeysRecord);
  return keys.length === 0 || keys.some((k) => defKeys.includes(k));
}

/**
 * Resolves a def to a full GridStyle, applying layout defaults a def can still override.
 *
 * `insetHandled` means a shell already pads the table off the viewport (`CenteredLayout`, the new layouts).
 */
export function resolveStyles(
  style: GridStyle | GridStyleDef,
  insetHandled: boolean = false,
  inDocumentScrollLayout: boolean = false,
): GridStyle {
  const layoutDefaults = getLayoutDefaults(insetHandled, inDocumentScrollLayout);

  // Spread `style` last so an explicit def always wins over the layout default.
  if (isGridStyleDef(style)) return getTableStyles({ ...layoutDefaults, ...style });
  // Otherwise, if not `isGridStyleDef`, then apply the layout defaults.
  if (style === defaultStyle) return getTableStyles(layoutDefaults);
  // Any other full GridStyle is opaque — the app picked every rule, so leave it alone.
  return style;
}

/** Page tables match the page surface; an inset shell also borders and rounds the table. */
function getLayoutDefaults(insetHandled: boolean, inDocumentScrollLayout: boolean): GridStyleDef {
  // An inset shell is never full-bleed, so it takes precedence over the page's scroll mode.
  if (insetHandled) return { allWhite: true, bordered: true, roundedHeader: true };
  if (inDocumentScrollLayout) return { allWhite: true, roundedHeader: false };
  return {};
}
