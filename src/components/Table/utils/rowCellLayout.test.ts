import type { GridDataRow } from "src/components/Table/components/Row";
import type { GridColumnWithId } from "src/components/Table/types";
import { getRowCellLayout } from "src/components/Table/utils/rowCellLayout";
import { EXPANDABLE_HEADER, HEADER } from "src/components/Table/utils/utils";
import { beamRightPaneWidthVar, beamSideNavLayoutWidthVar } from "src/layouts/layoutVars";

type Row =
  | { kind: "header"; data: undefined }
  | { kind: "expandableHeader"; data: undefined }
  | { kind: "data"; data: undefined };

const dataRow: GridDataRow<Row> = { kind: "data", id: "1", data: undefined };
const headerRow: GridDataRow<Row> = { kind: HEADER, id: "header", data: undefined };
const expandableHeaderRow: GridDataRow<Row> = { kind: EXPANDABLE_HEADER, id: "expandableHeader", data: undefined };

function col(id: string, data: any, rest: Partial<GridColumnWithId<Row>> = {}): GridColumnWithId<Row> {
  return { id, header: id, expandableHeader: id, data, ...rest } as GridColumnWithId<Row>;
}

function resolve(
  columns: GridColumnWithId<Row>[],
  opts: { row?: GridDataRow<Row>; columnSizes?: string[]; expanded?: Record<string, number> } = {},
) {
  const { row = dataRow, columnSizes = columns.map(() => "100px"), expanded = {} } = opts;
  return getRowCellLayout<Row>({
    columns,
    columnSizes,
    row,
    rowApi: {} as any,
    level: 0,
    dragData: { rowRenderRef: { current: null } },
    tableState: {
      isExpandedColumn: (id: string) => id in expanded,
      numberOfExpandedChildren: (id: string) => expanded[id] ?? 0,
    },
    isHeader: row.kind === HEADER,
    isTotals: false,
    isExpandableHeader: row.kind === EXPANDABLE_HEADER,
    isGroupHeader: false,
    hasExpandableHeader: false,
    sortOn: undefined,
  });
}

describe("getRowCellLayout", () => {
  it("skips the columns a colspan covers and widens the spanning cell", () => {
    // Given a first cell that spans two columns
    const columns = [col("a", { content: "A", colspan: 2 }), col("b", "B"), col("c", "C")];
    // When resolved
    const cells = resolve(columns, { columnSizes: ["100px", "200px", "300px"] });
    // Then the covered column renders nothing
    expect(cells.map((c) => c?.column.id)).toEqual(["a", undefined, "c"]);
    // And the spanning cell sums both widths
    expect(cells[0]).toMatchObject({ colspan: 2, widthCalc: "100px + 200px", hasRightDivider: true });
    // And the last cell has no column to its right
    expect(cells[2]).toMatchObject({ colspan: 1, widthCalc: "300px", hasRightDivider: false });
  });

  it("hands a hidden-on-expand column's slot to the next cell of the expandable header", () => {
    // Given an expanded column that hides itself, with two expanded children (itself and "b")
    const columns = [col("a", "A", { hideOnExpand: true }), col("b", "B"), col("c", "C")];
    const expanded = { a: 2 };
    // When the expandable header row is resolved
    const cells = resolve(columns, { row: expandableHeaderRow, expanded });
    // Then "a" is hidden, and its expandable header renders in "b"'s slot, spanning its one visible child
    expect(cells.map((c) => c && { id: c.column.id, columnIndex: c.columnIndex, colspan: c.colspan })).toEqual([
      undefined,
      { id: "a", columnIndex: 1, colspan: 2 },
      undefined,
    ]);
    // And the header row keeps "b" in its own slot
    expect(resolve(columns, { row: headerRow, expanded }).map((c) => c?.column.id)).toEqual([undefined, "b", "c"]);
  });

  it("offsets sticky cells by the columns before (left) or after (right) them", () => {
    // Given two sticky-left columns and a sticky-right column
    const columns = [
      col("a", "A", { sticky: "left" }),
      col("b", "B", { sticky: "left" }),
      col("c", "C"),
      col("d", "D", { sticky: "right" }),
    ];
    // When resolved
    const cells = resolve(columns, { columnSizes: ["100px", "50px", "200px", "80px"] });
    // Then each left cell is offset by the side nav plus the columns before it
    expect(cells[0]?.sticky?.left).toBe(`var(${beamSideNavLayoutWidthVar}, 0px)`);
    expect(cells[1]?.sticky?.left).toBe(`calc(var(${beamSideNavLayoutWidthVar}, 0px) + (100px))`);
    // And the right cell by the right pane
    expect(cells[3]?.sticky).toEqual({ side: "right", left: "auto", right: `var(${beamRightPaneWidthVar}, 0px)` });
    // And each cell sees the sticky-left width before it
    expect(cells.map((c) => c?.minStickyLeftOffset)).toEqual([0, 100, 150, 150]);
    expect(cells[2]?.sticky).toBeUndefined();
  });

  it("holds off pinning until the offset columns are measured", () => {
    // Given a sticky column after a column still sized by the `fr` fallback
    const columns = [col("a", "A"), col("b", "B", { sticky: "left" })];
    // When resolved
    const cells = resolve(columns, { columnSizes: ["calc((100% - 100px) * 1)", "100px"] });
    // Then it isn't sticky yet
    expect(cells[1]?.sticky).toBeUndefined();
  });

  it("flags only the first content column", () => {
    // Given an action column before two content columns
    const columns = [col("select", "", { isAction: true }), col("a", "A"), col("b", "B")];
    // When resolved
    const cells = resolve(columns);
    // Then only the first content column is flagged
    expect(cells.map((c) => c?.isFirstContentColumn)).toEqual([false, true, false]);
  });
});
