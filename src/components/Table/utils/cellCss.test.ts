import { getTableStyles } from "src/components/Table/TableStyles";
import type { GridColumnWithId } from "src/components/Table/types";
import { type RowDetailsForCellCss, cellCss } from "src/components/Table/utils/cellCss";
import type { ResolvedCell } from "src/components/Table/utils/rowCellLayout";
import { Css, Tokens } from "src/Css";

const style = getTableStyles({});
const column = { id: "a", header: "A", data: "" } as GridColumnWithId<any>;

const bodyRow: RowDetailsForCellCss = {
  as: "div",
  style,
  columns: [column, { ...column, id: "b" } as GridColumnWithId<any>],
  isHeader: false,
  isTotals: false,
  isExpandableHeader: false,
  isGroupHeader: false,
  isBodyRow: true,
  isFirstHeadCellRow: false,
  isLastBodyRow: false,
  hasTrailingCompanion: false,
  hasExpandableHeader: false,
  stripedColumnIds: undefined,
  levelCellCss: undefined,
  firstContentColumnCss: undefined,
  firstContentColumnIndent: undefined,
  rowActionsCellCss: undefined,
  rowStyleCellCss: undefined,
  isActive: false,
  isLastKeptRow: false,
  showsPinned: false,
  aiWash: false,
};

function resolved(overrides: Partial<ResolvedCell<any>> = {}): ResolvedCell<any> {
  return {
    column,
    columnIndex: 0,
    maybeContent: "A",
    isExpanded: false,
    colspan: 1,
    isFirstContentColumn: false,
    expandedCountRemaining: 0,
    sticky: undefined,
    minStickyLeftOffset: 0,
    hasRightDivider: true,
    widthCalc: "100px",
    ...overrides,
  };
}

const opts = { alignment: "left", isHighlighted: false } as const;

/** A Truss style value without its debug info, which names the source line. */
function value(v: unknown): unknown {
  return Array.isArray(v) ? v.filter((part) => !(part && typeof part === "object" && "src" in part)) : v;
}

/** Takes the width as a variable, like `cellCss` does, so Truss sets it at runtime rather than compiling a class. */
function width(calc: string): unknown {
  return value(Css.w(calc).$.width);
}

const red = value(Css.bgRed100.$.backgroundColor);
const green = value(Css.bgGreen100.$.backgroundColor);

describe("cellCss", () => {
  it("lets the cell's css win over the row style and the active row", () => {
    // Given an active row with a row-style background, and a cell with its own background
    const row = { ...bodyRow, isActive: true, rowStyleCellCss: Css.bgRed100.$ };
    const cell = resolved({ maybeContent: { content: "A", css: Css.bgGreen100.$ } });
    // When the cell's css is built
    const css = cellCss(row, cell, opts);
    // Then the cell's background wins
    expect(value(css.backgroundColor)).toEqual(green);
  });

  it("lets pinned rows win over the cell's css, and the AI wash win over both", () => {
    // Given a pinned row, and a cell with its own background
    const cell = resolved({ maybeContent: { content: "A", css: Css.bgGreen100.$ } });
    // Then the pinned background wins
    expect(value(cellCss({ ...bodyRow, showsPinned: true }, cell, opts).backgroundColor)).toEqual(
      value(style.pinnedRowCss!.backgroundColor),
    );
    // And when the row is also in AI mode, the AI wash wins
    expect(value(cellCss({ ...bodyRow, showsPinned: true, aiWash: true }, cell, opts).backgroundColor)).toEqual(
      value(Css.bgColor(Tokens.AiFieldBg).$.backgroundColor),
    );
  });

  it("applies the first content column's styles and indent to that column only", () => {
    // Given a row with first-content-column styles and a level indent
    const row = { ...bodyRow, firstContentColumnCss: Css.bgRed100.$, firstContentColumnIndent: 8 };
    // When building the first content column, and another column
    const first = cellCss(row, resolved({ isFirstContentColumn: true }), opts);
    const other = cellCss(row, resolved({ columnIndex: 1 }), opts);
    // Then only the first content column gets the styles, and narrows by the indent
    expect(value(first.backgroundColor)).toEqual(red);
    expect(value(first.width)).toEqual(width("calc(100px - 8px)"));
    expect(value(other.backgroundColor)).not.toEqual(red);
    expect(value(other.width)).toEqual(width("calc(100px)"));
  });

  it("strips a layout gutter's padding even when the cell sets its own", () => {
    // Given a gutter column whose cell sets padding
    const gutter = { ...column, isLayoutGutter: true } as GridColumnWithId<any>;
    const cell = resolved({ column: gutter, maybeContent: { content: "", css: Css.px3.$ } });
    // When the cell's css is built
    const css = cellCss(bodyRow, cell, opts);
    // Then the gutter has no horizontal padding
    expect(value(css.paddingLeft)).toEqual(value(Css.px0.$.paddingLeft));
    expect(value(css.paddingRight)).toEqual(value(Css.px0.$.paddingRight));
  });
});
