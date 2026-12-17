import type { GridColumn, GridColumnWithId } from "src/components/Table/types";
import { deriveColumnIds } from "src/components/Table/utils/columnNames";
import {
  assignDefaultColumnIds,
  calcColumnSizes,
  collapseColumn,
  dragHandleColumn,
  firstContentControlPx,
  groupColumns,
  rowControlColumns,
  selectColumn,
  toLayoutColumns,
} from "src/components/Table/utils/columns";

describe("columns", () => {
  it("drops drag, select, and collapse from the layout and keeps other columns", () => {
    // Given drag, select, collapse, and two content columns
    const columns = [
      dragHandleColumn(),
      collapseColumn(),
      selectColumn(),
      { id: "name", header: "Name" },
      { id: "value", header: "Value", isAction: true },
    ] as GridColumnWithId<any>[];

    // When laying the columns out
    const layout = toLayoutColumns(columns);

    // Then only the content and action columns remain, in order
    expect(layout.map((column) => column.id)).toEqual(["name", "value"]);
  });

  it("orders row control columns as drag, collapse, then select", () => {
    // Given row control columns passed in any order
    const columns = [selectColumn(), collapseColumn(), dragHandleColumn()] as GridColumnWithId<any>[];

    // When extracting row control columns
    const controls = rowControlColumns(columns);

    // Then they render in drag -> collapse -> select order
    expect(controls.map((c) => c.id)).toEqual(["beamDragHandleColumn", "beamCollapseColumn", "beamSelectColumn"]);
  });

  it("pins the first content column when a control column is sticky", () => {
    // Given a sticky select column and an unsticky name column
    const columns = [
      { id: "gutter", isLayoutGutter: true },
      selectColumn({ sticky: "left" }),
      { id: "name", header: "Name" },
      { id: "value", header: "Value", sticky: "right" },
    ] as GridColumnWithId<any>[];

    // When laying the columns out
    const layout = toLayoutColumns(columns);

    // Then the name column picks up the left stickiness and the value column keeps its own
    expect(layout.map((column) => column.sticky)).toEqual([undefined, "left", "right"]);
  });

  it("leaves an already sticky content column alone", () => {
    // Given a content column that is already sticky right
    const columns = [collapseColumn({ sticky: "left" }), { id: "name", sticky: "right" }] as GridColumnWithId<any>[];

    // When laying the columns out
    const layout = toLayoutColumns(columns);

    // Then the content column keeps sticky right
    expect(layout[0].sticky).toBe("right");
  });

  it("adds drag, collapse, and select width to the first content column", () => {
    // Given a fixed name column and drag, collapse, and select controls
    const columns = [
      { id: "name", w: "220px" },
      { id: "value", w: "100px" },
    ] as GridColumnWithId<any>[];

    // When sizing the layout columns
    const sizes = calcColumnSizes(
      columns,
      undefined,
      0,
      [],
      undefined,
      firstContentControlPx([dragHandleColumn(), collapseColumn(), selectColumn()]),
    );

    // Then the name column grows by drag (26px), collapse (36px), and select (24px)
    expect(sizes).toEqual(["306px", "100px"]);
  });

  it("keeps a resized first content column at the dragged width", () => {
    // Given a name column the user has already resized
    const columns = [{ id: "name", w: "220px" }, { id: "value" }] as GridColumnWithId<any>[];

    // When sizing with a resized width
    const sizes = calcColumnSizes(columns, undefined, 0, [], { name: 300 }, 60);

    // Then the resized width is the whole cell and flexible columns do not also lose 60px
    expect(sizes[0]).toBe("300px");
    expect(sizes[1]).toBe("((100% - 0% - 300px) * (1 / 1))");
  });

  describe("column names", () => {
    it("defaults name to a string header and keeps generated ids", () => {
      // Given a header-only column, a named column, and a column with a function header
      const columns = [
        { header: "Plan Code" },
        { header: "Sqft", name: "Square Feet" },
        { header: () => "Beds" },
      ] as GridColumn<any>[];

      // When assigning default ids
      const result = assignDefaultColumnIds(columns);

      // Then only the string header fills in a missing name, and ids stay position-based
      expect(result.map((c) => c.name)).toEqual(["Plan Code", "Square Feet", undefined]);
      expect(result.map((c) => c.id)).toEqual(["beamColumn_0", "beamColumn_1", "beamColumn_2"]);
    });

    it("leaves proxy columns like selectColumn alone", () => {
      // Given a select column, whose method-missing proxy answers `name` with a cell renderer
      const select = selectColumn<any>();

      // When assigning default ids and deriving ids
      assignDefaultColumnIds([select]);
      deriveColumnIds([select]);

      // Then its id is unchanged and no string name was assigned
      expect(select.id).toBe("beamSelectColumn");
      expect(typeof select.name).not.toBe("string");
    });

    it("prefixes a header-derived name in groupColumns", () => {
      // Given a header-only leaf inside a group
      const [leaf] = groupColumns<any>({ id: "sycamore", header: "The Sycamore", columns: [{ header: "Cost" }] });

      // When deriving ids
      deriveColumnIds([leaf]);

      // Then the name carries the group label and the id stays unique to the group
      expect(leaf.name).toBe("The Sycamore: Cost");
      expect(leaf.id).toBe("theSycamoreCost");
    });

    it("derives ids from name or header, and keeps explicit ids", () => {
      // Given a header-only column, a named column with a function header, and one with an explicit id
      const columns = [
        { header: "Plan Code" },
        { header: () => "Beds", name: "Bedrooms" },
        { header: "Sqft", id: "squareFeet" },
      ] as GridColumn<any>[];

      // When deriving ids
      deriveColumnIds(columns);

      // Then ids come from the name or header, and the explicit id wins
      expect(columns.map((c) => c.id)).toEqual(["planCode", "bedrooms", "squareFeet"]);
      expect(columns.map((c) => c.name)).toEqual(["Plan Code", "Bedrooms", "Sqft"]);
    });

    it("throws when a derived id is already taken", () => {
      // Given an explicit "price" id and a "Price" header without one
      const columns = [{ header: "Cost", id: "price" }, { header: "Price" }] as GridColumn<any>[];

      // When deriving ids, then it asks for an explicit id
      expect(() => deriveColumnIds(columns)).toThrow('Column "Price" derives the id "price"');
    });
  });
});
