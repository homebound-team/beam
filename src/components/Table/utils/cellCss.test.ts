import { getTableStyles } from "src/components/Table/TableStyles";
import type { GridColumnWithId } from "src/components/Table/types";
import { type RowDetailsForCellCss, cellCss } from "src/components/Table/utils/cellCss";
import type { ResolvedCell } from "src/components/Table/utils/rowCellLayout";
import { Css, Palette, Tokens } from "src/Css";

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
  change: undefined,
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
const yellow = value(Css.bgYellow50.$.backgroundColor);
const grey = value(Css.bgGray50.$.backgroundColor);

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

  describe("change", () => {
    it("lets a row change win over the cell's css, active, pinned and the AI wash", () => {
      // Given an added row that is also active, pinned and in AI mode, and a cell with its own background
      const row = { ...bodyRow, isActive: true, showsPinned: true, aiWash: true, change: "added" as const };
      const cell = resolved({ maybeContent: { content: "A", css: Css.bgGreen100.$ } });
      // When the cell's css is built
      const css = cellCss(row, cell, opts);
      // Then the added fill wins
      expect(value(css.backgroundColor)).toEqual(yellow);
    });

    it("lets a cell's change win over its row's", () => {
      // Given a changed row, and a cell whose value was removed
      const row = { ...bodyRow, change: "changed" as const };
      const cell = resolved({ maybeContent: { content: "A", change: "removed" } });
      // When the cell's css is built
      const css = cellCss(row, cell, opts);
      // Then the cell shows as removed
      expect(value(css.backgroundColor)).toEqual(grey);
    });

    it("mutes and strikes through a removed cell, over its AI text treatment", () => {
      // Given an AI cell that was removed
      const cell = resolved({ maybeContent: { content: "A", aiMode: true, change: "removed" } });
      // When the cell's css is built
      const css = cellCss(bodyRow, cell, opts);
      // Then the text is muted and struck through
      expect(value(css.color)).toEqual(value(Css.color(Palette.Gray500).$.color));
      expect([value(css.textDecoration)].flat()).toEqual([value(Css.tdlt.$.textDecoration)].flat());
    });

    it("uses the style's change css, and falls back to the defaults without it", () => {
      // Given a style that overrides the changed fill, and a custom style with no change fields
      const custom = { ...style, changedCss: Css.bgRed100.$ };
      const bare = { cellCss: {} };
      const cell = resolved({ maybeContent: { content: "A", change: "changed" } });
      // Then the override is used, and the bare style gets the default
      expect(value(cellCss({ ...bodyRow, style: custom }, cell, opts).backgroundColor)).toEqual(red);
      expect(value(cellCss({ ...bodyRow, style: bare }, cell, opts).backgroundColor)).toEqual(yellow);
    });

    it("ignores a change on header rows", () => {
      // Given a header cell marked as changed
      const row = { ...bodyRow, isHeader: true, isBodyRow: false, change: "changed" as const };
      const cell = resolved({ maybeContent: { content: "A", change: "changed" } });
      // When the cell's css is built
      const css = cellCss(row, cell, opts);
      // Then it has no change fill
      expect(value(css.backgroundColor)).not.toEqual(yellow);
    });
  });
});
