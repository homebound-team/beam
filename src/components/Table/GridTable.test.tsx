import { act, fireEvent, within } from "@testing-library/react";
import { observable } from "mobx";
import { type MutableRefObject, useCallback, useContext, useMemo, useState } from "react";
import {
  cardDataBlockSlot,
  cardEyebrowSlot,
  cardInteractiveFooterSlot,
  cardLeftEyebrowSlot,
  cardProgressSlot,
  cardRightEyebrowSlot,
  cardStatusSlot,
  cardTitleSlot,
} from "src/components/Table/cardSlots";
import { fieldCell } from "src/components/Table/components/cell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable, type OnRowSelect, setRunningInJest } from "src/components/Table/GridTable";
import { type GridTableApi, GridTableApiImpl, useGridTableApi } from "src/components/Table/GridTableApi";
import { defaultStyle, type RowStyles } from "src/components/Table/TableStyles";
import type { GridColumn, GridColumnWithId } from "src/components/Table/types";
import {
  actionColumn,
  assignDefaultColumnIds,
  calcColumnLayout,
  calcColumnSizes,
  collapseColumn,
  column,
  fieldColumn,
  firstContentControlPx,
  generateColumnId,
  groupColumns,
  layoutGutterLeftColumnId,
  layoutGutterRightColumnId,
  rowActionsColumn,
  selectColumn,
  sumColumnSizesPx,
  toLayoutColumns,
  withColumnGutters,
} from "src/components/Table/utils/columns";
import type { GridRowLookup } from "src/components/Table/utils/GridRowLookup";
import { simpleDataRows, simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { TableStateContext } from "src/components/Table/utils/TableState";
import { emptyCell, matchesFilter } from "src/components/Table/utils/utils";
import { Css, maybeCssVar, Palette, Tokens } from "src/Css";
import { useComputed } from "src/hooks/useComputed";
import { SelectField } from "src/inputs/SelectField";
import { TextField } from "src/inputs/TextField";
import { DocumentScrollLayoutProvider } from "src/layouts/DocumentScrollLayoutContext";
import {
  beamRightPaneWidthVar,
  documentScrollChromeLeft,
  documentScrollChromeWidth,
  documentScrollContentWidth,
  stickyTableHeaderOffset,
} from "src/layouts/layoutVars";
import { setViewport } from "src/tests/viewport";
import { isDefined, noop } from "src/utils/helpers";
import {
  cell,
  cellAnd,
  cellOf,
  click,
  render,
  row,
  tableSnapshot,
  type,
  typeAndWait,
  wait,
  withRouter,
} from "src/utils/rtl";
import { Temporal } from "temporal-polyfill";
import { vi } from "vitest";
import type { GridCellContent } from "./components/cell";

// Most of our tests use this simple Row and 2 columns
type Data = { name: string; value: number | undefined | null };
type Row = SimpleHeaderAndData<Data>;

const idColumn: GridColumn<Row> = { id: "id", header: () => "Id", data: (data, { row }) => row.id };
const nameColumn: GridColumn<Row> = { id: "name", header: () => "Name", data: ({ name }) => name };
const valueColumn: GridColumn<Row> = { id: "value", header: () => "Value", data: ({ value }) => value };
const columns = [nameColumn, valueColumn];

const rows: GridDataRow<Row>[] = [
  simpleHeader,
  { kind: "data", id: "1", data: { name: "foo", value: 1 } },
  { kind: "data", id: "2", data: { name: "bar", value: 2 } },
];

// Make a `NestedRow` ADT for a table with a header + 3 levels of nesting
type TotalsRow = { kind: "totals"; id: string; data: undefined };
type HeaderRow = { kind: "header"; id: string; data: undefined };
type ParentRow = { kind: "parent"; id: string; data: { name: string } };
type ChildRow = { kind: "child"; id: string; data: { name: string } };
type GrandChildRow = { kind: "grandChild"; id: string; data: { name: string } };
type NestedRow = TotalsRow | HeaderRow | ParentRow | ChildRow | GrandChildRow;

// I tried https://github.com/keiya01/react-performance-testing#count-renders but
// it didn't work with our fake timers, so this is easier for now.
let renderedNameColumn: string[] = [];
beforeEach(() => {
  renderedNameColumn = [];
  sessionStorage.clear();
});
afterAll(() => sessionStorage.clear());

// And two columns for NestedRow
// TODO Move this to the bottom of the file in it's own PR
const nestedColumns: GridColumn<NestedRow>[] = [
  {
    totals: emptyCell,
    header: (data, { row }) => <Collapse id={row.id} />,
    parent: (data, { row }) => <Collapse id={row.id} />,
    child: (data, { row }) => (row.children?.length > 0 ? <Collapse id={row.id} /> : ""),
    grandChild: () => "",
    // The chevron stays its own column. The select checkbox renders in the Name cell.
    isAction: true,
  },
  selectColumn<NestedRow>({
    totals: emptyCell,
  }),
  {
    totals: emptyCell,
    header: () => "Name",
    parent: (data, { row }) => ({
      content() {
        renderedNameColumn.push(row.id);
        return <div>{data.name}</div>;
      },
      value: data.name,
    }),
    child: (data, { row }) => ({
      content() {
        renderedNameColumn.push(row.id);
        return <div css={Css.ml2.$}>{data.name}</div>;
      },
      value: data.name,
    }),
    grandChild: (data, { row }) => ({
      content() {
        renderedNameColumn.push(row.id);
        return <div css={Css.ml4.$}>{data.name}</div>;
      },
      value: data.name,
    }),
  },
];

describe("GridTable", () => {
  it("can align things", async () => {
    // Given a column that aligns center
    const valueColumn: GridColumn<Row> = {
      header: () => ({ content: "Value", alignment: "center" }),
      data: (row) => ({ content: row.value, alignment: "center" }),
    };
    const r = await render(<GridTable columns={[nameColumn, valueColumn]} rows={rows} />);
    // Then we add the center class
    expect(cell(r, 0, 1)).toHaveStyle({ justifyContent: "center" });
    expect(cell(r, 1, 1)).toHaveStyle({ justifyContent: "center" });
  });

  it("can align a column", async () => {
    // Given a column
    const valueColumn: GridColumn<Row> = {
      // And we have a default alignment
      align: "right",
      header: () => "Value",
      // But we can also override it if needed
      data: (row) => ({ content: row.value, alignment: "center" }),
    };
    const r = await render(<GridTable columns={[nameColumn, valueColumn]} rows={rows} />);
    // Then we applied the default of right aligned
    expect(cell(r, 0, 1)).toHaveStyle({ justifyContent: "flex-end" });
    // And also the override of center aligned
    expect(cell(r, 1, 1)).toHaveStyle({ justifyContent: "center" });
  });

  it("unwraps rows with a data key", async () => {
    // Given a column using the `With` type
    type Row = SimpleHeaderAndData<Data>;
    const valueColumn: GridColumn<Row> = {
      header: "Value",
      // Then we can destructure directly against data
      data: ({ value }) => value,
    };
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    // And it's rendered correctly
    const r = await render(<GridTable columns={[valueColumn]} rows={rows} />);
    expect(cell(r, 1, 0)).toHaveTextContent("1");
    expect(cell(r, 2, 0)).toHaveTextContent("2");
  });

  it("does not truncate reaodnly select fields", async () => {
    // Given a column with a select field
    const longText = "Something very long that have to wrap here";
    const selectColumn: GridColumn<Row> = {
      header: "Select",
      w: "150px",
      data: (row) => ({
        content: (
          <SelectField
            label="field"
            getOptionLabel={(r) => r.name}
            getOptionValue={(r) => r.id}
            value={row.value}
            onSelect={noop}
            options={[{ id: row.value, name: row.name }]}
            readOnly
          />
        ),
      }),
    };
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { name: longText, value: 1 } }];
    // And it's rendered with row height flexible
    const r = await render(<GridTable style={{ rowHeight: "flexible" }} columns={[selectColumn]} rows={rows} />);

    // Then field do not have any Css.truncate styles
    expect(r.field).not.toHaveStyle({ whiteSpace: "nowrap" });
    expect(r.field).not.toHaveStyle({ overflow: "hidden" });
    expect(r.field).not.toHaveStyle({ textOverflow: "ellipsis" });
  });

  it("uses 4px vertical padding for field cells and field columns on flexible rows", async () => {
    // Given a flexible table with a conditional field cell and a field column
    const columns: GridColumn<Row>[] = [
      { header: "Name", data: ({ name }) => name },
      {
        header: "Value",
        data: ({ value }, { row }) => (row.id === "field" ? fieldCell({ content: String(value) }) : String(value)),
      },
      fieldColumn({ header: "Field", data: ({ value }) => String(value) }),
    ];
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "plain", data: { name: "foo", value: 1 } },
      { kind: "data", id: "field", data: { name: "bar", value: 2 } },
    ];
    // When rendered
    const r = await render(<GridTable style={{ rowHeight: "flexible" }} columns={columns} rows={rows} />);
    // Then the field column affects every body row, while fieldCell only affects its marked row
    expect(cell(r, 1, 1)).toHaveStyle({ paddingTop: "12px", paddingBottom: "12px" });
    expect(cell(r, 1, 2)).toHaveStyle({ paddingTop: "4px", paddingBottom: "4px" });
    expect(cell(r, 2, 1)).toHaveStyle({ paddingTop: "4px", paddingBottom: "4px" });
    expect(cell(r, 2, 2)).toHaveStyle({ paddingTop: "4px", paddingBottom: "4px" });
    expect(cell(r, 1, 0)).toHaveStyle({ paddingTop: "12px", paddingBottom: "12px" });
    expect(cell(r, 0, 2)).toHaveStyle({ paddingTop: "12px", paddingBottom: "12px" });
  });

  it("does not tighten field cell or field column padding on fixed rows", async () => {
    // Given a fixed-height table with a field cell and field column
    const columns: GridColumn<Row>[] = [
      { header: "Value", data: ({ value }) => fieldCell({ content: String(value) }) },
      fieldColumn({ header: "Field", data: ({ value }) => String(value) }),
    ];
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { name: "foo", value: 1 } }];
    // When rendered
    const r = await render(<GridTable style={{ rowHeight: "fixed" }} columns={columns} rows={rows} />);
    // Then the fixed row height is unchanged
    expect(cell(r, 1, 0)).not.toHaveStyle({ paddingTop: "4px" });
    expect(cell(r, 1, 0)).not.toHaveStyle({ paddingBottom: "4px" });
    expect(cell(r, 1, 1)).not.toHaveStyle({ paddingTop: "4px" });
    expect(cell(r, 1, 1)).not.toHaveStyle({ paddingBottom: "4px" });
  });

  it("outlines fields in table cells, without the row hover border", async () => {
    // Given a table with a text field in each body row
    const columns: GridColumn<Row>[] = [
      { header: "Name", data: (_, { row }) => <TextField label={`name_${row.id}`} value="x" onChange={noop} /> },
    ];
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { name: "foo", value: 1 } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the field has the default outline and fill (jsdom doesn't compute `border-color` from truss's variable)
    expect(r.name_1.parentElement!.style.getPropertyValue("--borderColor")).toBe(
      maybeCssVar(Tokens.FieldBorderDefault),
    );
    expect(r.name_1.parentElement).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.FieldBgDefault) });
    // And it doesn't take the row hover border
    expect(r.name_1.parentElement).not.toHaveClass("beam-bhc");
  });

  it("lets field cell css override the flexible padding", async () => {
    // Given a field cell with its own vertical padding
    const columns: GridColumn<Row>[] = [
      { header: "Value", data: ({ value }) => fieldCell({ content: String(value), css: Css.pyPx(8).$ }) },
    ];
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { name: "foo", value: 1 } }];
    // When rendered in a flexible table
    const r = await render(<GridTable style={{ rowHeight: "flexible" }} columns={columns} rows={rows} />);
    // Then the cell css wins
    expect(cell(r, 1, 0)).toHaveStyle({ paddingTop: "8px", paddingBottom: "8px" });
  });

  it("can have per-row styles", async () => {
    // Given the data row has specific row and cell styling
    const rowStyles: RowStyles<Row> = {
      header: {},
      data: { cellCss: Css.red500.$, rowCss: Css.bgRed500.$ },
    };
    const r = await render(<GridTable {...{ columns, rows, rowStyles }} />);
    // Then the data row has the style added
    expect(row(r, 1)).toHaveStyle({ backgroundColor: Palette.Red500 });
    // TODO Ideally assert against the maybeDarken'd but the target isn't working on our fancy hover + child selector
    // expect(row(r, 1)).toHaveStyleRule("background-color", Palette.Primary, { target: ":hover>*" });
    // And the cell style is added to both cells
    expect(cell(r, 1, 0)).toHaveStyle({ color: Palette.Red500 });
    expect(cell(r, 1, 1)).toHaveStyle({ color: Palette.Red500 });
    // But the header row does not have any of these
    expect(row(r, 0)).not.toHaveStyle({ backgroundColor: Palette.Red500 });
    expect(cell(r, 0, 0)).not.toHaveStyle({ color: Palette.Red500 });
    expect(cell(r, 0, 1)).not.toHaveStyle({ color: Palette.Red500 });
  });

  it("can have dynamic per-row styles", async () => {
    // Given the data row css changes based on the row's value
    const rowStyles: RowStyles<Row> = {
      header: {},
      data: {
        rowCss: (row) => (row.data.value === 1 ? Css.bgRed500.$ : Css.bgGreen500.$),
        cellCss: (row) => (row.data.value === 1 ? Css.green500.$ : Css.red500.$),
      },
    };
    const r = await render(<GridTable {...{ columns, rows, rowStyles }} />);
    // Then the rowCss styles the 1st row and 2nd are differently
    expect(row(r, 1)).toHaveStyle({ backgroundColor: Palette.Red500 });
    expect(row(r, 2)).toHaveStyle({ backgroundColor: Palette.Green500 });
    // And the cellCss also styles the 1st row and 2nd are differently
    expect(cell(r, 1, 0)).toHaveStyle({ color: Palette.Green500 });
    expect(cell(r, 2, 0)).toHaveStyle({ color: Palette.Red500 });
  });

  it("dims the table and blocks clicks while loading", async () => {
    // Given a table that is waiting on a new query
    // When rendered
    const r = await render(<GridTable {...{ columns, rows }} loading />);
    // Then the whole table is dimmed and non-interactive
    expect(r.gridTable).toHaveStyle({ opacity: "0.5", pointerEvents: "none" });
  });

  it("floats a spinner over the table's visible area that never blocks clicks while loading", async () => {
    // Given a table that is waiting on a new query
    // When rendered
    const r = await render(<GridTable {...{ columns, rows }} loading />);
    // Then the spinner floats outside the dimmed table so it stays legible
    expect(r.gridTable_loadingOverlay).toHaveStyle({ position: "fixed", pointerEvents: "none" });
    expect(r.gridTable_loadingOverlay).toContainElement(r.gridTable_loadingSpinner);
    expect(r.gridTable).not.toContainElement(r.gridTable_loadingOverlay);
    // And it is inset past the side nav and sticky chrome rather than spanning the whole viewport
    expect(r.gridTable_loadingOverlay).toHaveStyle({
      top: stickyTableHeaderOffset(),
      left: documentScrollChromeLeft(),
      width: `calc(${documentScrollChromeWidth()} - var(${beamRightPaneWidthVar}, 0px))`,
    });
  });

  it("does not dim the table when not loading", async () => {
    // Given a table with its rows loaded
    // When rendered
    const r = await render(<GridTable {...{ columns, rows }} />);
    // Then nothing is dimmed and no spinner is shown
    expect(r.gridTable).not.toHaveStyle({ opacity: "0.5" });
    expect(r.query.gridTable_loadingOverlay).toBeNull();
  });

  it("can apply cell-specific styling", async () => {
    // Given a column
    const nameColumn: GridColumn<Row> = {
      header: () => "Name",
      // That returns dynamic values from its GridCellContent.css
      data: ({ name }) => ({
        content: name,
        css: name === "foo" ? Css.bgRed500.$ : Css.bgRed100.$,
      }),
    };
    // When we render the data
    const rows: GridDataRow<Row>[] = [
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(<GridTable columns={[nameColumn]} rows={rows} />);
    // Then the rows are styled appropriately
    expect(cell(r, 0, 0)).toHaveStyle({ backgroundColor: Palette.Red500 });
    expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: Palette.Red100 });
  });

  describe("subText", () => {
    const subTextRows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "", value: 2 } },
    ];
    const subTextColumns: GridColumn<Row>[] = [
      { header: "Name", data: ({ name }) => ({ content: name, subText: "Updated today" }) },
    ];

    it("shows muted text under body cell content", async () => {
      // Given a column whose body cells set subText
      // When rendered
      const r = await render(<GridTable columns={subTextColumns} rows={subTextRows} />);
      // Then the body cell shows the content with the subText under it, in small muted text
      expect(cell(r, 1, 0)).toHaveTextContent("fooUpdated today");
      expect(within(cell(r, 1, 0)).getByText("Updated today")).toHaveStyle({
        fontSize: "12px",
        color: maybeCssVar(Tokens.OnSurfaceMuted),
      });
    });

    it("throws when a header cell sets subText", async () => {
      // Given a column whose header sets subText
      const columns: GridColumn<Row>[] = [
        { id: "name", header: { content: "Name", subText: "Header sub" }, data: ({ name }) => name },
      ];
      // When rendered
      // Then it fails, since header cells don't show subText
      await expect(render(<GridTable columns={columns} rows={subTextRows} />)).rejects.toThrow(
        "Column name sets subText on a header cell, but only body and totals cells show subText",
      );
    });

    it("shows subText under totals cell content", async () => {
      // Given a totals row whose cell sets subText
      type WithTotals = Row | TotalsRow;
      const columns: GridColumn<WithTotals>[] = [
        { header: "Name", totals: { content: "Total", subText: "Avg 2" }, data: ({ name }) => name },
      ];
      const rows: GridDataRow<WithTotals>[] = [
        simpleHeader,
        { kind: "totals", id: "totals", data: undefined },
        { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      ];
      // When rendered
      const r = await render(<GridTable columns={columns} rows={rows} />);
      // Then the totals cell shows the subText under its content
      expect(cell(r, 1, 0)).toHaveTextContent("TotalAvg 2");
      expect(within(cell(r, 1, 0)).getByText("Avg 2")).toHaveStyle({ fontSize: "12px" });
    });

    it("hides subText when the content is empty", async () => {
      // Given a column with subText on every row
      // When rendered with a row whose name is empty
      const r = await render(<GridTable columns={subTextColumns} rows={subTextRows} />);
      // Then that row shows only the empty cell
      expect(cell(r, 2, 0)).toHaveTextContent(/^-$/);
    });

    it("keeps subText out of the cell's onClick link", async () => {
      // Given a linked cell with subText
      const columns: GridColumn<Row>[] = [
        { header: "Name", data: ({ name }) => ({ content: name, onClick: "/foo", subText: "Updated today" }) },
      ];
      // When rendered
      const r = await render(<GridTable columns={columns} rows={subTextRows} />, withRouter());
      // Then the link wraps only the content
      expect(cell(r, 1, 0).querySelector("a")).toHaveTextContent(/^foo$/);
      expect(
        within(cell(r, 1, 0))
          .getByText("Updated today")
          .closest("a"),
      ).toBeNull();
    });

    it("clamps subText to one line in fixed rows", async () => {
      // Given a column with subText
      // When rendered with fixed rows
      const r = await render(<GridTable style={{ rowHeight: "fixed" }} columns={subTextColumns} rows={subTextRows} />);
      // Then the subText truncates, with the full text in its title
      const subText = within(cell(r, 1, 0)).getByText("Updated today");
      expect(subText).toHaveStyle({ whiteSpace: "nowrap", textOverflow: "ellipsis" });
      expect(subText).toHaveAttribute("title", "Updated today");
    });

    it("wraps subText in flexible rows", async () => {
      // Given a column with subText
      // When rendered with flexible rows
      const r = await render(
        <GridTable style={{ rowHeight: "flexible" }} columns={subTextColumns} rows={subTextRows} />,
      );
      // Then the subText wraps, with no title
      const subText = within(cell(r, 1, 0)).getByText("Updated today");
      expect(subText).not.toHaveStyle({ whiteSpace: "nowrap" });
      expect(subText).not.toHaveAttribute("title");
    });
  });

  describe("aiMode", () => {
    it("paints data row cells with AiFieldBg", async () => {
      // Given one data row with aiMode and one without
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, aiMode: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      ];
      // When rendered
      const r = await render(<GridTable columns={columns} rows={rows} />);
      // Then the aiMode row's cells use the AI field background
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
      expect(cell(r, 1, 1)).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
      // And the sibling without aiMode does not
      expect(cell(r, 2, 0)).not.toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
    });

    it("wins over the pinned row highlight", async () => {
      // Given an aiMode row
      const api = new GridTableApiImpl<Row>();
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, aiMode: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      ];
      const r = await render(<GridTable api={api} columns={columns} rows={rows} />);
      // When the row is also pinned
      act(() => api.pinRow("1"));
      // Then the AI wash still wins over Blue50
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
      expect(cell(r, 1, 0)).not.toHaveStyle({ backgroundColor: Palette.Blue50 });
    });

    it("clears the fill when rerendered with the same data and aiMode false", async () => {
      // Given a stable data object on an aiMode row
      const data = { name: "foo", value: 1 };
      function Harness({ aiMode }: { aiMode: boolean }) {
        return <GridTable columns={columns} rows={[simpleHeader, { kind: "data", id: "1", data, aiMode }]} />;
      }
      const r = await render(<Harness aiMode />);
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
      // When the same data is passed with aiMode off
      await r.rerender(<Harness aiMode={false} />);
      // Then the AI fill is gone
      expect(cell(r, 1, 0)).not.toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
    });

    it("reevaluates a function aiMode when its observables change", async () => {
      // Given aiMode that reads a MobX box
      const pending = observable.box(true);
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, aiMode: () => pending.get() },
      ];
      const r = await render(<GridTable columns={columns} rows={rows} />);
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
      // When the observable flips without rebuilding rows
      act(() => pending.set(false));
      // Then the wash is gone
      expect(cell(r, 1, 0)).not.toHaveStyle({ backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
    });

    it("styles a GridCellContent.aiMode cell's text with the AI treatment", async () => {
      // Given a column that only marks the first row's cell as aiMode
      const aiNameColumn: GridColumn<Row> = {
        header: "Name",
        data: ({ name }, { row }) => ({ content: name, aiMode: row.id === "1" }),
      };
      // When rendered
      const r = await render(<GridTable columns={[aiNameColumn]} rows={rows} />);
      // Then only that cell is purple and semibold
      expect(cell(r, 1, 0)).toHaveStyle({ color: maybeCssVar(Tokens.AiFieldFg), fontWeight: "600" });
      expect(cell(r, 2, 0)).not.toHaveStyle({ color: maybeCssVar(Tokens.AiFieldFg) });
    });

    it("lets GridCellContent.css override the aiMode text color", async () => {
      // Given an aiMode cell that also passes its own color
      const aiNameColumn: GridColumn<Row> = {
        header: "Name",
        data: ({ name }) => ({ content: name, aiMode: true, css: Css.red500.$ }),
      };
      // When rendered
      const r = await render(<GridTable columns={[aiNameColumn]} rows={rows} />);
      // Then the caller's css wins
      expect(cell(r, 1, 0)).toHaveStyle({ color: Palette.Red500 });
    });
  });

  describe("change", () => {
    it("paints every cell of a changed row, and wins over the pinned highlight", async () => {
      // Given an added row and an unchanged sibling
      const api = new GridTableApiImpl<Row>();
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, change: "added" },
        { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      ];
      const r = await render(<GridTable api={api} columns={columns} rows={rows} />);
      // When the added row is pinned
      act(() => api.pinRow("1"));
      // Then each of its cells keeps the added fill and is marked for the hover rule
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: Palette.Yellow50 });
      expect(cell(r, 1, 1)).toHaveStyle({ backgroundColor: Palette.Yellow50 });
      expect(cell(r, 1, 1)).toHaveAttribute("data-change", "added");
      // And the sibling is untouched
      expect(cell(r, 2, 0)).not.toHaveStyle({ backgroundColor: Palette.Yellow50 });
      expect(cell(r, 2, 0)).not.toHaveAttribute("data-change");
    });

    it("paints only the cell given a GridCellContent.change", async () => {
      // Given a value column that marks the first row's value as changed
      const changedValueColumn: GridColumn<Row> = {
        header: "Value",
        data: ({ value }, { row }) => ({
          content: value,
          change: row.id === "1" ? "changed" : undefined,
          tooltip: row.id === "1" ? "Originally: 2" : undefined,
        }),
      };
      // When rendered
      const r = await render(<GridTable columns={[nameColumn, changedValueColumn]} rows={rows} />);
      // Then only that cell is painted and marked
      expect(cell(r, 1, 1)).toHaveStyle({ backgroundColor: Palette.Yellow50 });
      expect(cell(r, 1, 1)).toHaveAttribute("data-change", "changed");
      expect(cell(r, 1, 0)).not.toHaveStyle({ backgroundColor: Palette.Yellow50 });
      expect(cell(r, 2, 1)).not.toHaveAttribute("data-change");
    });

    it("reevaluates a function change when its observables change", async () => {
      // Given a change that reads a MobX box
      const change = observable.box<"removed" | undefined>("removed");
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, change: () => change.get() },
      ];
      const r = await render(<GridTable columns={columns} rows={rows} />);
      expect(cell(r, 1, 0)).toHaveStyle({ textDecoration: "line-through" });
      // When the observable clears without rebuilding rows
      act(() => change.set(undefined));
      // Then the removed styling is gone
      expect(cell(r, 1, 0)).not.toHaveStyle({ textDecoration: "line-through" });
    });

    it("gives a removed row's companion the removed styling", async () => {
      // Given a removed row with a companion
      const r = await render(
        <GridTable<Row>
          columns={columns}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              change: "removed",
              companion: () => <span>Companion</span>,
            },
          ]}
        />,
      );
      // Then the companion matches its row
      expect(cell(r, 2, 0)).toHaveStyle({ backgroundColor: Palette.Gray50, textDecoration: "line-through" });
      expect(cell(r, 2, 0)).toHaveAttribute("data-change", "removed");
    });
  });

  it("can draw left and right borders on specific columns", async () => {
    const leftBorderColumn: GridColumn<Row> = {
      header: () => "Border Left",
      data: ({ value }) => value,
      border: "left",
    };
    const rightBorderColumn: GridColumn<Row> = {
      header: () => "Border Right",
      data: ({ value }) => value,
      border: "right",
    };

    const r = await render(<GridTable columns={[nameColumn, leftBorderColumn, rightBorderColumn]} rows={rows} />);

    // Border color uses CSS vars (SurfaceSeparator); assert geometry that jsdom resolves reliably.
    expect(cell(r, 0, 1)).toHaveStyle({ borderLeftStyle: "solid", borderLeftWidth: "1px" });
    expect(cell(r, 1, 1)).toHaveStyle({ borderLeftStyle: "solid", borderLeftWidth: "1px" });
    expect(cell(r, 0, 2)).toHaveStyle({ borderRightStyle: "solid", borderRightWidth: "1px" });
    expect(cell(r, 1, 2)).toHaveStyle({ borderRightStyle: "solid", borderRightWidth: "1px" });
    expect(cell(r, 0, 0)).not.toHaveStyle({ borderLeftWidth: "1px" });
  });

  it("can customize border styling for bordered columns via GridStyle.borderStyle", async () => {
    const borderedColumn: GridColumn<Row> = {
      header: () => "Border Left",
      data: ({ value }) => value,
      border: "left",
    };

    const r = await render(
      <GridTable
        columns={[nameColumn, borderedColumn]}
        rows={rows}
        // And the custom border style adds a padding in px, not an increment like `pl2`.
        // An increment compiles to `calc(var(--t-spacing) * n)`, which jsdom gives back only
        // on the 1st getComputedStyle call for an element; later calls drop all four padding
        // longhands, the static ones too. toHaveStyle calls getComputedStyle once per asserted
        // property, so an increment padding reads as empty in every assertion but the first.
        style={{ ...defaultStyle, borderStyle: Css.bc(Tokens.TextDisabled).plPx(8).$ }}
      />,
    );

    // Then both the header and data cells keep the border geometry
    expect(cell(r, 0, 1)).toHaveStyle({ borderLeftStyle: "solid", borderLeftWidth: "1px" });
    expect(cell(r, 1, 1)).toHaveStyle({ borderLeftStyle: "solid", borderLeftWidth: "1px" });
    // And pick up the rest of the custom border style
    expect(cell(r, 0, 1)).toHaveStyle({ paddingLeft: "8px" });
    expect(cell(r, 1, 1)).toHaveStyle({ paddingLeft: "8px" });
  });

  describe("client-side sorting", () => {
    it("can sort", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the data is initially render sorted by 1st column
      expect(cell(r, 1, 0)).toHaveTextContent("a");

      // And when sorted by column 1
      click(r.sortHeader_0);
      // Then 'name: c' row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");

      // And when sorted by column 2
      click(r.sortHeader_1);
      // Then the `value: 1` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");

      // Rows that move into/out of the last-body-row position re-render once,
      // because last-row styling is now applied directly on row cells.
      expect(row(r, 1).getAttribute("data-render")).toEqual("2");
      // The middle row never becomes the last row, so it stays memoized.
      expect(row(r, 2).getAttribute("data-render")).toEqual("1");
      expect(row(r, 3).getAttribute("data-render")).toEqual("2");
    });

    it("can sort by other value", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          // And the value column returns a JSX.Element and a value
          columns={[
            nameColumn,
            { header: () => "Value", data: ({ value }) => ({ value, content: <div>{value}</div> }) },
          ]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then when sorted by the 2nd column
      const { sortHeader_1 } = r;
      click(sortHeader_1);
      // Then the `value: 1` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");
    });

    it("can sort by value functions", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          // And the value column returns a JSX.Element and a value function (i.e. from a proxy)
          columns={[
            nameColumn,
            {
              header: () => "Value",
              data: ({ value }) => ({
                value: () => value,
                content: <div>{value}</div>,
              }),
            },
          ]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then when sorted by the 2nd column
      const { sortHeader_1 } = r;
      click(sortHeader_1);
      // Then the `value: 1` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");
    });

    it("can sort by dedicated sort values", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            {
              header: () => "Value",
              data: (row) => ({
                // And the value is the name, for filtering
                value: row.name,
                // But the sort value is set to the numeric value
                sortValue: row.value,
                content: <div>{row.name}</div>,
              }),
            },
          ]}
          sorting={{ on: "client", initial: [generateColumnId(1), "ASC"] }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the `value: 1` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");
    });

    it("can sort PlainDate sort values", async () => {
      // Given the table is using client-side sorting with Temporal.PlainDate sort values
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            {
              id: "plainDate",
              header: () => "Date",
              data: (row) => ({
                value: row.name,
                sortValue: Temporal.PlainDate.from(`2024-01-0${row.value}`),
                content: <div>{row.name}</div>,
              }),
            },
          ]}
          sorting={{ on: "client", initial: ["plainDate", "ASC"] }}
          rows={[
            simpleHeader,
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the earliest PlainDate row is first
      expect(cell(r, 1, 0)).toHaveTextContent("c");
      expect(cell(r, 2, 0)).toHaveTextContent("b");
      expect(cell(r, 3, 0)).toHaveTextContent("a");
    });

    it("can sort undefined values", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            { header: () => "Value", data: ({ value }) => ({ value, content: <div>{value}</div> }) },
          ]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // And the 2nd row's value is undefined
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: undefined } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
            { kind: "data", id: "4", data: { name: "d", value: undefined } },
          ]}
        />,
      );
      // Then when sorted by the 2nd column
      click(r.sortHeader_1);
      // Then the `value: undefined` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("a");
      expect(cell(r, 2, 0)).toHaveTextContent("d");
      expect(cell(r, 3, 0)).toHaveTextContent("c");
      expect(cell(r, 4, 0)).toHaveTextContent("b");
    });

    it("can have only a single column sortable", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable
          // And the 2nd column has sorting disabled
          columns={[nameColumn, { ...valueColumn, clientSideSort: false }]}
          sorting={{ on: "client" }}
          rows={[simpleHeader, { kind: "data", id: "2", data: { name: "b", value: 2 } }]}
        />,
      );
      // Then we have only a single sort header in the dom
      expect(r.sortHeader_0).toBeDefined();
      expect(r.query.sortHeader_1).toBeNull();
    });

    it("can sort primary rows", async () => {
      // Given the table is using client-side sorting
      type FavoriteData = { name: string; value: number; favorite: boolean };
      type FavoriteRow = SimpleHeaderAndData<FavoriteData>;

      const favNameColumn: GridColumn<FavoriteRow> = { header: () => "Name", data: ({ name }) => name };
      const favValueColumn: GridColumn<FavoriteRow> = { header: () => "Value", data: ({ value }) => value };
      const favoriteColumn: GridColumn<FavoriteRow> = {
        id: "favorite",
        header: () => "Favorite",
        data: ({ favorite }) => favorite,
      };

      const r = await render(
        <GridTable
          columns={[favNameColumn, favValueColumn, favoriteColumn]}
          sorting={{ on: "client", primary: [favoriteColumn.id!, "DESC"] }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "4", data: { name: "b", value: 2, favorite: true } },
            { kind: "data", id: "1", data: { name: "a", value: 3, favorite: false } },
            { kind: "data", id: "3", data: { name: "c", value: 1, favorite: false } },
            { kind: "data", id: "2", data: { name: "d", value: 1, favorite: true } },
            { kind: "data", id: "5", data: { name: "e", value: 3, favorite: false } },
            { kind: "data", id: "6", data: { name: "f", value: 1, favorite: false } },
          ]}
        />,
      );
      // Then the data is initially render sorted by 1st column
      expect(cell(r, 1, 0)).toHaveTextContent("b");

      // And when sorted by column 2
      click(r.sortHeader_1);
      // Then the `value: 1` row is first
      expect(cell(r, 1, 0)).toHaveTextContent("d");

      // And when sorted by column 1
      click(r.sortHeader_0);
      // Then 'name: b' row is first
      expect(cell(r, 1, 0)).toHaveTextContent("b");
      // Rows that move into/out of the first-body-row slot can re-render as
      // sorting changes which row receives first-row inline styling.
      expect(row(r, 1).getAttribute("data-render")).toEqual("3");
      expect(row(r, 2).getAttribute("data-render")).toEqual("3");
      expect(row(r, 3).getAttribute("data-render")).toEqual("1");
    });

    it("can inverse sort primary rows", async () => {
      // Given the table is using client-side sorting
      type FavoriteData = { name: string; value: number; favorite: boolean };
      type FavoriteRow = SimpleHeaderAndData<FavoriteData>;

      const favNameColumn: GridColumn<FavoriteRow> = { header: () => "Name", data: ({ name }) => name };
      const favValueColumn: GridColumn<FavoriteRow> = { header: () => "Value", data: ({ value }) => value };
      const favoriteColumn: GridColumn<FavoriteRow> = {
        id: "favorite",
        header: () => "Favorite",
        data: ({ favorite }) => favorite,
      };

      const r = await render(
        <GridTable
          columns={[favNameColumn, favValueColumn, favoriteColumn]}
          sorting={{ on: "client", primary: [favoriteColumn.id!, "ASC"] }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "4", data: { name: "b", value: 2, favorite: true } },
            { kind: "data", id: "1", data: { name: "a", value: 3, favorite: false } },
            { kind: "data", id: "3", data: { name: "c", value: 1, favorite: false } },
            { kind: "data", id: "2", data: { name: "d", value: 1, favorite: true } },
            { kind: "data", id: "5", data: { name: "e", value: 3, favorite: false } },
            { kind: "data", id: "6", data: { name: "f", value: 1, favorite: false } },
          ]}
        />,
      );
      // Then the data is initially render sorted by 1st column
      // The last row will have our primarily sorted values
      expect(cell(r, 6, 0)).toHaveTextContent("d");

      // And when sorted by column 2
      click(r.sortHeader_1);
      // Then the `value: 1` row is first
      expect(cell(r, 6, 0)).toHaveTextContent("b");

      // And when sorted by column 1
      click(r.sortHeader_0);
      // Then 'name: b' row is first
      expect(cell(r, 6, 0)).toHaveTextContent("d");
      // Rows that move into/out of the first-body-row slot can re-render as
      // sorting changes which row receives first-row inline styling.
      expect(row(r, 1).getAttribute("data-render")).toEqual("3");
      expect(row(r, 2).getAttribute("data-render")).toEqual("3");
      expect(row(r, 3).getAttribute("data-render")).toEqual("1");
    });

    it("can be initially sorted by a column id", async () => {
      // Given a table
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          // And it wants to be initially sorted by column 1/asc
          sorting={{ on: "client", initial: [valueColumn.id!, "ASC"] }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the data is sorted by value
      expect(cell(r, 1, 0)).toHaveTextContent("c");
      expect(cell(r, 2, 0)).toHaveTextContent("b");
    });

    it("initially sorts by the 1st column is not specified", async () => {
      // Given a table
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          // And there is no initial sort given
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the data is sorted by name
      expect(cell(r, 1, 0)).toHaveTextContent("a");
      expect(cell(r, 2, 0)).toHaveTextContent("b");
    });

    it("reverts to initial sorted column", async () => {
      // Given a table
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          // And there is an initial sort defined
          sorting={{ on: "client", initial: ["someRandomId", "ASC"] }}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 2 } },
            { kind: "data", id: "2", data: { name: "b", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      expect(cell(r, 1, 1)).toHaveTextContent("2");
      // When initializing sort on the "value" column
      click(r.sortHeader_1);
      // Then expect ASC order
      expect(cell(r, 1, 1)).toHaveTextContent("1");
      // And when clicking a 2nd time
      click(r.sortHeader_1);
      // Then expect DESC order
      expect(cell(r, 1, 1)).toHaveTextContent("3");
      // And when clicking a 3rd time
      click(r.sortHeader_1);
      // Then expect the order to have been reset
      expect(cell(r, 1, 1)).toHaveTextContent("2");
    });

    it("initializes with undefined sort", async () => {
      // Given a table
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          // And the initial sort is explicitly set to `undefined`
          sorting={{ on: "client", initial: undefined }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // Then the data remains unsorted
      expect(cell(r, 1, 0)).toHaveTextContent("b");
      expect(cell(r, 2, 0)).toHaveTextContent("a");
      expect(cell(r, 3, 0)).toHaveTextContent("c");
    });

    it("reverts to initially undefined sort", async () => {
      // Given a table
      const r = await render(
        <GridTable
          columns={[nameColumn, valueColumn]}
          // And the initial sort is explicitly set to `undefined`
          sorting={{ on: "client", initial: undefined }}
          rows={[
            simpleHeader,
            // And the data is initially unsorted
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            { kind: "data", id: "1", data: { name: "a", value: 3 } },
            { kind: "data", id: "3", data: { name: "c", value: 1 } },
          ]}
        />,
      );
      // When initializing sort on the "name" column
      click(r.sortHeader_0);
      // Then expect ASC order
      expect(cell(r, 1, 0)).toHaveTextContent("a");
      // And when clicking a 2nd time
      click(r.sortHeader_0);
      // Then expect DESC order
      expect(cell(r, 1, 0)).toHaveTextContent("c");
      // And when clicking a 3rd time
      click(r.sortHeader_0);
      // Then expect the order to have been reset
      expect(cell(r, 1, 0)).toHaveTextContent("b");
    });

    it("can sort nested rows", async () => {
      // Given a table with nested rows
      function TestComponent() {
        const [, setCount] = useState(0);
        const columns = useMemo(() => [nameColumn, valueColumn], []);
        const rows = useMemo<GridDataRow<Row>[]>(() => {
          return [
            simpleHeader,
            // And the data is initially unsorted
            {
              ...{ kind: "data", id: "2", data: { name: "2", value: 2 } },
              children: [
                { kind: "data", id: "20", data: { name: "1", value: 1 } },
                { kind: "data", id: "21", data: { name: "2", value: 2 } },
              ],
            },
            {
              ...{ kind: "data", id: "1", data: { name: "1", value: 1 } },
              children: [
                { kind: "data", id: "10", data: { name: "1", value: 1 } },
                { kind: "data", id: "11", data: { name: "2", value: 2 } },
              ],
            },
          ];
        }, []);
        return (
          <div>
            <button data-testid="rerenderParent" onClick={() => setCount(1)}>
              rerender
            </button>
            <GridTable
              columns={columns}
              // And there is no initial sort given
              sorting={{ on: "client" }}
              rows={rows}
            />
          </div>
        );
      }

      const r = await render(<TestComponent />);

      // Then the data is sorted by 1 (1 2) then 2 (1 2)
      expect(cell(r, 1, 0)).toHaveTextContent("1");
      expect(cell(r, 2, 0)).toHaveTextContent("1");
      expect(cell(r, 3, 0)).toHaveTextContent("2");
      expect(cell(r, 4, 0)).toHaveTextContent("2");
      expect(cell(r, 5, 0)).toHaveTextContent("1");
      expect(cell(r, 6, 0)).toHaveTextContent("2");

      // And when we reverse the sort
      click(r.sortHeader_0);
      // Then the data is sorted by 2 (2 1) then 1 (2 1)
      expect(cell(r, 1, 0)).toHaveTextContent("2");
      expect(cell(r, 2, 0)).toHaveTextContent("2");
      expect(cell(r, 3, 0)).toHaveTextContent("1");
      expect(cell(r, 4, 0)).toHaveTextContent("1");
      expect(cell(r, 5, 0)).toHaveTextContent("2");
      expect(cell(r, 6, 0)).toHaveTextContent("1");

      // And the header row re-rendered
      expect(row(r, 0).getAttribute("data-render")).toEqual("1");
      // Data rows mostly stay memoized. Rows that transition into/out of the
      // first/last body-row slots can re-render once for inline row-edge styling updates.
      expect(row(r, 1).getAttribute("data-render")).toEqual("2");
      expect(row(r, 2).getAttribute("data-render")).toEqual("2");
      expect(row(r, 3).getAttribute("data-render")).toEqual("1");
      expect(row(r, 4).getAttribute("data-render")).toEqual("2");
      expect(row(r, 5).getAttribute("data-render")).toEqual("1");
      expect(row(r, 6).getAttribute("data-render")).toEqual("2");

      // And the table re-renders for some other reason
      click(r.rerenderParent);

      // Then memoization did not break: the only extra renders remain the rows that
      // changed first/last-row status, and parent rerenders do not fan out further.
      expect(row(r, 0).getAttribute("data-render")).toEqual("1");
      expect(row(r, 1).getAttribute("data-render")).toEqual("2");
      expect(row(r, 2).getAttribute("data-render")).toEqual("2");
      expect(row(r, 3).getAttribute("data-render")).toEqual("1");
      expect(row(r, 4).getAttribute("data-render")).toEqual("2");
      expect(row(r, 5).getAttribute("data-render")).toEqual("1");
      expect(row(r, 6).getAttribute("data-render")).toEqual("2");
    });

    it("throws an error if a column value is not sortable", async () => {
      // Given the table is using client-side sorting
      const nameColumn: GridColumn<Row> = {
        header: () => "Name",
        // And we have a column that returns a react component w/o GridCellContent
        data: ({ name }) => <div>{name}</div>,
      };
      // Then the render will fail
      await expect(
        render(
          <GridTable
            columns={[nameColumn, valueColumn]}
            sorting={{ on: "client" }}
            rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 3 } }]}
          />,
        ),
      ).rejects.toThrow("Column 0 passed an unsortable value, use GridCellContent or clientSideSort=false");
    });

    it("can fixedSort rows and filter (filterable)", async () => {
      // Given the table with 3 rows with pins
      const r = await render(
        <GridTable<Row>
          filter={"d"}
          columns={[nameColumn, valueColumn]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            // pin that is filterable
            { kind: "data", id: "1", fixedSort: { at: "first", filter: true }, data: { name: "a", value: 11 } },
            // pin that is not filterable
            { kind: "data", id: "2", fixedSort: { at: "first", filter: false }, data: { name: "b", value: 10 } },
            // traditional pin that by default is not filterable
            { kind: "data", id: "3", fixedSort: "first", data: { name: "c", value: 3 } },
          ]}
        />,
      );

      // We expect the 1 record to not be visible
      // and the 2 record to be in the first row
      expect(cell(r, 1, 0)).toHaveTextContent("b");
      // and the 3 record to be the second row
      expect(cell(r, 2, 0)).toHaveTextContent("c");
    });
  });

  describe("server-side sorting", () => {
    it("works", async () => {
      // Given the table is using server-side sorting
      const onSort = vi.fn();
      const r = await render(
        <GridTable
          // And the 1st column has a sortValue callback
          columns={[{ ...nameColumn, serverSideSortKey: "name" }, valueColumn]}
          sorting={{ on: "server", value: undefined, onSort }}
          rows={rows}
        />,
      );
      // It is initially not sorted
      expect(r.sortHeader_icon_0).not.toBeVisible();

      // Then when sorted by the 1st column
      click(r.sortHeader_0);
      // Then the callback was called
      expect(onSort).toHaveBeenCalledWith("name", "ASC");
      // And we show the sort toggle
      expect(r.sortHeader_icon_0).toHaveAttribute("data-icon", "sortUp");
      expect(r.sortHeader_icon_0).toBeVisible();
      // And the data was not reordered (we defer to the server-side)
      expect(cell(r, 1, 0)).toHaveTextContent("foo");

      // And when we sort again
      click(r.sortHeader_0);
      // Then it was called again but desc
      expect(onSort).toHaveBeenCalledWith("name", "DESC");
      // And we flip the sort toggle
      expect(r.sortHeader_icon_0).toHaveAttribute("data-icon", "sortDown");
      expect(r.sortHeader_icon_0).toBeVisible();

      // And when we sort again
      click(r.sortHeader_0);
      // Then it was called again with undefined
      expect(onSort).toHaveBeenCalledWith(undefined, undefined);
      // And we hide the sort toggle (back to the initial sort)
      expect(r.sortHeader_icon_0).not.toBeVisible();
    });

    it("doesn't sort columns w/o onSort", async () => {
      // Given the table is using server-side sorting
      const onSort = vi.fn();
      const r = await render(
        <GridTable
          columns={[
            { ...nameColumn, serverSideSortKey: "name" },
            // And the 2nd column does not have a sortValue
            valueColumn,
          ]}
          sorting={{ on: "server", value: undefined, onSort }}
          rows={rows}
        />,
      );
      // Then there is only a single sort header
      expect(r.sortHeader_0).toBeDefined();
      expect(r.query.sortHeader_1).toBeNull();
    });

    it("initializes with asc sorting", async () => {
      // Given the table is using server-side sorting
      const onSort = vi.fn();
      const r = await render(
        <GridTable
          // And the 1st column has a sort key
          columns={[{ ...nameColumn, serverSideSortKey: "name" }, valueColumn]}
          sorting={{
            on: "server",
            // And the dataset already came back as sorted by [name, asc]
            value: ["name", "ASC"],
            onSort,
          }}
          rows={rows}
        />,
      );
      // Then it is shown as initially sorted asc
      expect(r.sortHeader_icon_0).toHaveAttribute("data-icon", "sortUp");
      expect(r.sortHeader_icon_0).toBeVisible();
    });

    it("initializes with desc sorting", async () => {
      // Given the table is using server-side sorting
      const onSort = vi.fn();
      const r = await render(
        <GridTable
          // And the 1st column has a sort key
          columns={[{ ...nameColumn, serverSideSortKey: "name" }, valueColumn]}
          sorting={{
            on: "server",
            // And the dataset already came back as sorted by [name, desc]
            value: ["name", "DESC"],
            onSort,
          }}
          rows={rows}
        />,
      );
      // Then it is shown as initially sorted desc
      expect(r.sortHeader_icon_0).toHaveAttribute("data-icon", "sortDown");
      expect(r.sortHeader_icon_0).toBeVisible();
    });

    it("can fixedSort rows first", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          sorting={{ on: "client", initial: [valueColumn.id!, "ASC"] }}
          rows={[
            simpleHeader,
            // And the 1st row is pinned first
            { kind: "data", id: "1", fixedSort: "first", data: { name: "a", value: 11 } },
            { kind: "data", id: "2", fixedSort: "first", data: { name: "b", value: 10 } },
            // And the middle rows need sorted
            { kind: "data", id: "3", data: { name: "c", value: 3 } },
            { kind: "data", id: "4", data: { name: "d", value: 1 } },
            // And the last rows are pinned last
            { kind: "data", id: "5", fixedSort: "last", data: { name: "e", value: 20 } },
            { kind: "data", id: "6", fixedSort: "last", data: { name: "f", value: 21 } },
          ]}
        />,
      );
      // Then the a/b rows stayed first
      expect(cell(r, 1, 0)).toHaveTextContent("a");
      expect(cell(r, 2, 0)).toHaveTextContent("b");
      // And the middle rows swapped
      expect(cell(r, 3, 0)).toHaveTextContent("d");
      expect(cell(r, 4, 0)).toHaveTextContent("c");
      // And the last rows stayed last
      expect(cell(r, 5, 0)).toHaveTextContent("e");
      expect(cell(r, 6, 0)).toHaveTextContent("f");
    });

    it("can fixedSort rows last", async () => {
      // Given the table is using client-side sorting
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn]}
          sorting={{ on: "client" }}
          rows={[
            simpleHeader,
            { kind: "data", id: "3", data: { name: "c", value: 3 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
            // And the last row is pinned first
            { kind: "data", id: "1", fixedSort: "last", data: { name: "a", value: 1 } },
          ]}
        />,
      );
      // Then the `value: 1` row stayed last
      expect(cell(r, 1, 0)).toHaveTextContent("b");
      expect(cell(r, 2, 0)).toHaveTextContent("c");
      expect(cell(r, 3, 0)).toHaveTextContent("a");
    });
  });

  describe("row pinning", () => {
    const pinRows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      { kind: "data", id: "3", data: { name: "zaz", value: 3 } },
    ];

    it("pins a row via the api, hoisting it to the top and de-duplicating it", async () => {
      const api = new GridTableApiImpl<Row>();
      const r = await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} />);

      // Nothing pinned initially
      expect(api.getPinnedRowIds()).toEqual([]);
      expect(api.isPinnedRow("2")).toBeUndefined();

      // When we pin row 2 (bar)
      act(() => api.pinRow("2"));

      // Then it's reported as pinned
      expect(api.getPinnedRowIds()).toEqual(["2"]);
      expect(api.isPinnedRow("2")).toBe("self");
      // And hoisted to the top (row 1, under the header), with the body now just foo/zaz — i.e.
      // "bar" is not duplicated back into the body (positional layout, like the filter tests above).
      expect(cell(r, 1, 0)).toHaveTextContent("bar");
      expect(cell(r, 2, 0)).toHaveTextContent("foo");
      expect(cell(r, 3, 0)).toHaveTextContent("zaz");
      // And the pinned row gets the blue highlight (`Blue50`)
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: Palette.Blue50 });
    });

    it("keeps a pinned row visible even when a filter would hide it", async () => {
      const api = new GridTableApiImpl<Row>();
      const r = await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} />);
      act(() => api.pinRow("2")); // bar

      // When a filter matches only "foo"
      await r.rerender(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} filter="foo" />);

      // Then the pinned "bar" stays visible at the top despite the filter, "foo" shows in the body,
      // and the unpinned non-match "zaz" is hidden.
      expect(cell(r, 1, 0)).toHaveTextContent("bar");
      expect(cell(r, 2, 0)).toHaveTextContent("foo");
      expect(r.queryByText("zaz")).not.toBeInTheDocument();
    });

    it("can unpin and toggle a row's pin", async () => {
      const api = new GridTableApiImpl<Row>();
      await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} />);

      act(() => api.pinRow("2"));
      expect(api.getPinnedRowIds()).toEqual(["2"]);
      act(() => api.unpinRow("2"));
      expect(api.getPinnedRowIds()).toEqual([]);

      act(() => api.togglePinnedRow("3"));
      expect(api.getPinnedRowIds()).toEqual(["3"]);
      act(() => api.togglePinnedRow("3"));
      expect(api.getPinnedRowIds()).toEqual([]);
    });

    it("pins a row on initial load via initPinned", async () => {
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <GridTable<Row>
          api={api}
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "foo", value: 1 } },
            { kind: "data", id: "2", initPinned: true, data: { name: "bar", value: 2 } },
            { kind: "data", id: "3", data: { name: "zaz", value: 3 } },
          ]}
        />,
      );
      expect(api.getPinnedRowIds()).toEqual(["2"]);
      expect(cell(r, 1, 0)).toHaveTextContent("bar");
    });

    it("renders rowActionsColumn pins on data rows (not the header) and toggles on click", async () => {
      // Given a rowActionsColumn that pins data rows
      const api = new GridTableApiImpl<Row>();
      const pins = rowActionsColumn<Row>({ pinnable: true });
      const r = await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn, pins]} rows={pinRows} />);

      // Then the header has no pin toggle, but each data row has a row-scoped one
      expect(within(cell(r, 0, 2)).queryByTestId("pinToggle")).toBeNull();
      // And the pin sits in the actions column after the content columns
      expect(within(cell(r, 1, 2)).getByTestId("pinToggle")).toBeInTheDocument();

      // When we click row 1's toggle
      click(within(cell(r, 1, 2)).getByTestId("pinToggle"));
      // Then it pins + hoists to the top
      expect(api.getPinnedRowIds()).toEqual(["1"]);
      expect(cell(r, 1, 1)).toHaveTextContent("1");

      // And clicking again unpins (the testid is row-scoped, so it stays stable despite the move)
      click(within(cell(r, 1, 2)).getByTestId("pinToggle"));
      expect(api.getPinnedRowIds()).toEqual([]);
    });

    it("does not render pin toggles without a rowActionsColumn", async () => {
      // Given a table without a rowActionsColumn
      const r = await render(<GridTable<Row> columns={[nameColumn, valueColumn]} rows={pinRows} />);
      // Then no row has a pin toggle
      expect(r.query.pinToggle).toBeNull();
    });

    it("keeps a pinned row visible after it's dropped from rows", async () => {
      // Given row 2 is pinned
      const api = new GridTableApiImpl<Row>();
      const r = await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} />);
      act(() => api.pinRow("2"));
      // When the page drops row 2 from its rows
      await r.rerender(
        <GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows.filter((r) => r.id !== "2")} />,
      );
      // Then it stays at the top and is still reported as pinned, ahead of the rows that remain
      expect(api.getPinnedRowIds()).toEqual(["2"]);
      expect(cell(r, 1, 0)).toHaveTextContent("bar");
      expect(cell(r, 2, 0)).toHaveTextContent("foo");
      expect(cell(r, 3, 0)).toHaveTextContent("zaz");
    });

    it("scrolls to a row by kind and id, counting pinned rows and the info message", async () => {
      setRunningInJest();
      // Given a virtual table with an info message and row 3 (zaz) pinned
      const api = new GridTableApiImpl<Row>();
      await render(
        <GridTable<Row> api={api} as="virtual" columns={[nameColumn, valueColumn]} rows={pinRows} infoMessage="Hi" />,
      );
      act(() => api.pinRow("3"));
      // And a stand-in for Virtuoso, which doesn't mount under vitest
      const scrollToIndex = vi.fn();
      api.virtuosoRef.current = { scrollToIndex } as any;

      // When we scroll to row 2 (bar)
      api.scrollToRow("data", "2", { align: "center" });
      // Then its index counts the header, the pinned zaz, the info message, and foo
      expect(scrollToIndex).toHaveBeenCalledWith({ index: 4, align: "center", behavior: "smooth" });
    });

    it("does not scroll to a pinned row, since it's always on screen", async () => {
      setRunningInJest();
      // Given a virtual table with row 3 (zaz) pinned
      const api = new GridTableApiImpl<Row>();
      await render(<GridTable<Row> api={api} as="virtual" columns={[nameColumn, valueColumn]} rows={pinRows} />);
      act(() => api.pinRow("3"));
      // And a stand-in for Virtuoso
      const scrollToIndex = vi.fn();
      api.virtuosoRef.current = { scrollToIndex } as any;

      // When we scroll to the pinned row
      api.scrollToRow("data", "3");
      // Then nothing scrolls
      expect(scrollToIndex).not.toHaveBeenCalled();
    });

    describe("with nested rows", () => {
      const nestedNameColumn: GridColumn<NestedRow> = {
        header: () => "Name",
        totals: emptyCell,
        parent: (data) => data.name,
        child: (data) => data.name,
        grandChild: (data) => data.name,
      };
      const nestedRows: GridDataRow<NestedRow>[] = [
        { kind: "header", id: "header", data: undefined },
        {
          kind: "parent",
          id: "p1",
          data: { name: "parent 1" },
          children: [
            {
              kind: "child",
              id: "p1c1",
              data: { name: "child p1c1" },
              children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
            },
          ],
        },
        { kind: "parent", id: "p2", data: { name: "parent 2" } },
      ];
      const pins = rowActionsColumn<NestedRow>({ pinnable: true });

      it("pins only the kinds listed in pinnable", async () => {
        // Given a column that only pins parents
        const parentPins = rowActionsColumn<NestedRow>({ pinnable: ["parent"] });
        const r = await render(<GridTable<NestedRow> columns={[nestedNameColumn, parentPins]} rows={nestedRows} />);
        // Then both parents get a pin toggle
        expect(within(cell(r, 1, 1)).getByTestId("pinToggle")).toBeInTheDocument();
        expect(within(cell(r, 4, 1)).getByTestId("pinToggle")).toBeInTheDocument();
        // And the child and grandchild don't
        expect(cell(r, 2, 1)).toBeEmptyDOMElement();
        expect(cell(r, 3, 1)).toBeEmptyDOMElement();
      });

      it("brings a pinned parent's children with it", async () => {
        // Given a nested table that pins every kind
        const api = new GridTableApiImpl<NestedRow>();
        const r = await render(
          <GridTable<NestedRow>
            api={api}
            columns={[collapseColumn<NestedRow>(), nestedNameColumn, pins]}
            rows={nestedRows}
          />,
        );
        // When parent 1 is pinned
        click(within(row(r, 1)).getByTestId("pinToggle"));
        // Then its whole subtree shows in the pinned section, and parent 2 stays in the body
        expect(cell(r, 1, 0)).toHaveTextContent("parent 1");
        expect(cell(r, 2, 0)).toHaveTextContent("child p1c1");
        expect(cell(r, 3, 0)).toHaveTextContent("grandchild p1c1g1");
        expect(cell(r, 4, 0)).toHaveTextContent("parent 2");
        expect(row(r, 5)).toBeUndefined();
        // And only the parent is reported as pinned, with its children pinned through it
        expect(api.getPinnedRowIds()).toEqual(["p1"]);
        expect(api.isPinnedRow("p1")).toBe("self");
        expect(api.isPinnedRow("p1c1")).toBe("parent");
        expect(api.isPinnedRow("p1c1g1")).toBe("parent");
        expect(api.isPinnedRow("p2")).toBeUndefined();
        // And the children's pins can't be toggled on their own
        expect(within(row(r, 2)).getByTestId("pinToggle")).toBeDisabled();
        expect(within(row(r, 3)).getByTestId("pinToggle")).toBeDisabled();

        // When parent 1 is unpinned
        click(within(row(r, 1)).getByTestId("pinToggle"));
        // Then its children go back to the body with it
        expect(api.getPinnedRowIds()).toEqual([]);
        expect(cell(r, 1, 0)).toHaveTextContent("parent 1");
        expect(cell(r, 2, 0)).toHaveTextContent("child p1c1");
        expect(within(row(r, 2)).getByTestId("pinToggle")).not.toBeDisabled();
      });

      it("collapses a pinned parent's children in the pinned section", async () => {
        // Given parent 1 is pinned
        const api = new GridTableApiImpl<NestedRow>();
        const r = await render(
          <GridTable<NestedRow>
            api={api}
            columns={[collapseColumn<NestedRow>(), nestedNameColumn, pins]}
            rows={nestedRows}
          />,
        );
        click(within(row(r, 1)).getByTestId("pinToggle"));
        // When it's collapsed
        act(() => api.toggleCollapsedRow("p1"));
        // Then its children are hidden, and parent 2 follows it in the body
        expect(cell(r, 1, 0)).toHaveTextContent("parent 1");
        expect(cell(r, 2, 0)).toHaveTextContent("parent 2");
        expect(row(r, 3)).toBeUndefined();
      });

      it("keeps a pinned parent's children after the parent is dropped from rows", async () => {
        // Given parent 1 is pinned, with its child and grandchild
        const api = new GridTableApiImpl<NestedRow>();
        const columns = [collapseColumn<NestedRow>(), nestedNameColumn, pins];
        const r = await render(<GridTable<NestedRow> api={api} columns={columns} rows={nestedRows} />);
        click(within(row(r, 1)).getByTestId("pinToggle"));
        // When the page drops that parent (and its children) from its rows
        await r.rerender(
          <GridTable<NestedRow> api={api} columns={columns} rows={nestedRows.filter((row) => row.id !== "p1")} />,
        );
        // Then the parent stays pinned and its children stay with it, ahead of parent 2
        expect(api.getPinnedRowIds()).toEqual(["p1"]);
        expect(api.isPinnedRow("p1c1")).toBe("parent");
        expect(api.isPinnedRow("p1c1g1")).toBe("parent");
        expect(cell(r, 1, 0)).toHaveTextContent("parent 1");
        expect(cell(r, 2, 0)).toHaveTextContent("child p1c1");
        expect(cell(r, 3, 0)).toHaveTextContent("grandchild p1c1g1");
        expect(cell(r, 4, 0)).toHaveTextContent("parent 2");
        expect(row(r, 5)).toBeUndefined();
      });

      it("keeps a pinned parent's children while searching", async () => {
        // Given parent 1 is pinned
        const r = await render(
          <GridTable<NestedRow> columns={[collapseColumn<NestedRow>(), nestedNameColumn, pins]} rows={nestedRows} />,
        );
        click(within(row(r, 1)).getByTestId("pinToggle"));
        // When searching for something only parent 2 matches
        await r.rerender(
          <GridTable<NestedRow>
            columns={[collapseColumn<NestedRow>(), nestedNameColumn, pins]}
            rows={nestedRows}
            filter="parent 2"
          />,
        );
        // Then parent 1 still shows its whole subtree, followed by parent 2
        expect(cell(r, 1, 0)).toHaveTextContent("parent 1");
        expect(cell(r, 2, 0)).toHaveTextContent("child p1c1");
        expect(cell(r, 3, 0)).toHaveTextContent("grandchild p1c1g1");
        expect(cell(r, 4, 0)).toHaveTextContent("parent 2");
        expect(row(r, 5)).toBeUndefined();
      });

      it("doesn't also keep a selected child of a pinned parent while searching", async () => {
        // Given parent 1 is pinned and its grandchild is selected
        const api = new GridTableApiImpl<NestedRow>();
        const columns = [collapseColumn<NestedRow>(), selectColumn<NestedRow>(), nestedNameColumn, pins];
        const r = await render(<GridTable<NestedRow> api={api} columns={columns} rows={nestedRows} />);
        click(within(row(r, 1)).getByTestId("pinToggle"));
        act(() => api.selectRow("p1c1g1"));
        // When searching for something only parent 2 matches
        await r.rerender(<GridTable<NestedRow> api={api} columns={columns} rows={nestedRows} filter="parent 2" />);
        // Then the grandchild shows under its pinned parent
        expect(cell(r, 3, 0)).toHaveTextContent("grandchild p1c1g1");
        // And isn't also counted as hidden by the search
        expect(r.queryByText(/hidden due to filters/)).toBeNull();
      });
    });

    it("does not hoist (or hide) a reserved row when it is pinned", async () => {
      const api = new GridTableApiImpl<Row>();
      const r = await render(<GridTable<Row> api={api} columns={[nameColumn, valueColumn]} rows={pinRows} />);

      // Pinning a reserved row (e.g. the header) is excluded from the pinned section, and the body
      // de-dup is sourced from that same set — so the header stays in place rather than vanishing.
      act(() => api.pinRow("header"));
      expect(api.getPinnedRowIds()).toEqual([]);
      expect(cell(r, 0, 0)).toHaveTextContent("Name");
      expect(cell(r, 1, 0)).toHaveTextContent("foo");
    });
  });

  describe("row actions", () => {
    const actionRows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "r1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "r2", data: { name: "bar", value: 2 } },
    ];
    const edit = { icon: "pencil" as const, label: "Edit", onClick: noop };
    const duplicate = { icon: "duplicate" as const, label: "Duplicate", onClick: noop };
    const remove = { icon: "trash" as const, label: "Delete", onClick: noop, destructive: true };

    it("draws a row's actions as icons, from a config computed from the row", async () => {
      // Given two actions per row, built from the row
      const onEdit = vi.fn();
      const columns = [
        nameColumn,
        valueColumn,
        rowActionsColumn<Row>({
          data: (data, { row }) => ({ actions: [{ ...edit, onClick: () => onEdit(row.id, data.name) }, remove] }),
        }),
      ];
      const r = await render(<GridTable<Row> columns={columns} rows={actionRows} />);
      // Then each row shows both as icons in the actions column, with no "overflow" menu
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("delete")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).queryByTestId("rowActions")).toBeNull();
      // And the header's actions cell is empty
      expect(cell(r, 0, 2)).toBeEmptyDOMElement();
      // When clicking an action
      click(within(cell(r, 2, 2)).getByTestId("edit"));
      // Then it's called with that row's data
      expect(onEdit).toHaveBeenCalledWith("r2", "bar");
    });

    it("gives actions that share an icon their own test ids", async () => {
      // Given two actions with the same icon
      const columns = [
        nameColumn,
        valueColumn,
        rowActionsColumn<Row>({ data: { actions: [edit, { ...edit, label: "Edit dates" }] } }),
      ];
      const r = await render(<GridTable<Row> columns={columns} rows={actionRows} />);
      // Then each is found by its label
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("editDates")).toBeInTheDocument();
    });

    it("shows the pin as an icon after the actions when there's room", async () => {
      // Given one action and a pin
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ pinnable: true, data: { actions: [edit] } })]}
          rows={actionRows}
        />,
      );
      // Then the pin shows right after the action
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("pinToggle")).toBeInTheDocument();
    });

    it("keeps the pin as an icon and moves the overflowing actions into the more menu", async () => {
      // Given three actions per row and a pin
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            valueColumn,
            rowActionsColumn<Row>({ pinnable: true, data: { actions: [edit, duplicate, remove] } }),
          ]}
          rows={actionRows}
        />,
        withRouter(),
      );
      // Then the first action and the pin show as icons, and the last two move into the menu
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("pinToggle")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).queryByTestId("duplicate")).toBeNull();
      expect(within(cell(r, 1, 2)).queryByTestId("delete")).toBeNull();
      click(within(cell(r, 1, 2)).getByTestId("rowActions"));
      expect(r.rowActions_duplicate).toBeTruthy();
      expect(r.rowActions_delete).toBeTruthy();
    });

    it("keeps the pin as an icon on phone-sized screens", async () => {
      // Given two actions per row and a pin on a phone-sized screen
      setViewport("sm");
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            valueColumn,
            rowActionsColumn<Row>({ pinnable: true, data: { actions: [edit, remove] } }),
          ]}
          rows={actionRows}
        />,
        withRouter(),
      );
      // Then the actions move into the menu, but the pin stays an icon
      expect(within(cell(r, 1, 2)).queryByTestId("edit")).toBeNull();
      expect(within(cell(r, 1, 2)).queryByTestId("delete")).toBeNull();
      expect(within(cell(r, 1, 2)).getByTestId("pinToggle")).toBeInTheDocument();
      click(within(cell(r, 1, 2)).getByTestId("rowActions"));
      expect(r.rowActions_edit).toBeTruthy();
      expect(r.rowActions_delete).toBeTruthy();
    });

    it("uses the desktop icon slots on tablet-sized screens", async () => {
      // Given three actions per row and a pin on a tablet-sized screen
      setViewport("md");
      const r = await render(
        <GridTable<Row>
          columns={[
            nameColumn,
            valueColumn,
            rowActionsColumn<Row>({ pinnable: true, data: { actions: [edit, duplicate, remove] } }),
          ]}
          rows={actionRows}
        />,
        withRouter(),
      );
      // Then the first action shows as an icon next to the pin, like on desktop, and the rest go in the menu
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("pinToggle")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).queryByTestId("duplicate")).toBeNull();
      expect(within(cell(r, 1, 2)).queryByTestId("delete")).toBeNull();
      expect(within(cell(r, 1, 2)).getByTestId("rowActions")).toBeInTheDocument();
    });

    it("shows a menu action as an icon that opens its own menu", async () => {
      // Given an "Add" menu action and two regular actions on desktop
      const onAddLabor = vi.fn();
      const add = {
        icon: "plus" as const,
        label: "Add",
        actions: [
          { icon: "wrench" as const, label: "Add Labor", onClick: onAddLabor },
          { icon: "cube" as const, label: "Add Material", onClick: noop },
        ],
      };
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit, remove, add] } })]}
          rows={actionRows}
        />,
        withRouter(),
      );
      // Then the first action and the menu action are icons, and the last action takes the "overflow" menu's slot
      expect(within(cell(r, 1, 2)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).getByTestId("delete")).toBeInTheDocument();
      expect(within(cell(r, 1, 2)).queryByTestId("rowActions")).toBeNull();
      // When opening the menu action and picking an item
      click(within(cell(r, 1, 2)).getByTestId("add"));
      click(r.add_addLabor);
      // Then that item's action runs
      expect(onAddLabor).toHaveBeenCalled();
    });

    it("gives each kind its own config, and leaves unlisted kinds empty", async () => {
      // Given parents that can be edited, children that can be deleted, and grandchildren that aren't listed
      const nestedNameColumn: GridColumn<NestedRow> = {
        header: "Name",
        totals: emptyCell,
        parent: (data) => data.name,
        child: (data) => data.name,
        grandChild: (data) => data.name,
      };
      const rows: GridDataRow<NestedRow>[] = [
        simpleHeader,
        {
          kind: "parent",
          id: "p1",
          data: { name: "parent" },
          children: [
            {
              kind: "child",
              id: "c1",
              data: { name: "child" },
              children: [{ kind: "grandChild", id: "g1", data: { name: "grandchild" } }],
            },
          ],
        },
      ];
      const actions = rowActionsColumn<NestedRow>({ parent: { actions: [edit] }, child: { actions: [remove] } });
      const r = await render(<GridTable<NestedRow> columns={[nestedNameColumn, actions]} rows={rows} />);
      // Then each listed kind gets its own actions
      expect(within(cell(r, 1, 1)).getByTestId("edit")).toBeInTheDocument();
      expect(within(cell(r, 1, 1)).queryByTestId("delete")).toBeNull();
      expect(within(cell(r, 2, 1)).getByTestId("delete")).toBeInTheDocument();
      expect(within(cell(r, 2, 1)).queryByTestId("edit")).toBeNull();
      // And the grandchild's actions cell is empty
      expect(cell(r, 3, 1)).toBeEmptyDOMElement();
    });

    it("doesn't ask for the header's config", async () => {
      // Given a config function
      const config = vi.fn(() => ({}));
      const columns = [nameColumn, valueColumn, rowActionsColumn<Row>({ data: config, header: config })];
      await render(<GridTable<Row> columns={columns} rows={actionRows} />);
      // Then it's only called for body rows
      expect(config.mock.calls.map(([, { row }]: any) => row.kind)).not.toContain("header");
    });

    describe("sticky", () => {
      const sticky = (api: GridTableApiImpl<Row>) =>
        api.tableState.columns.find((c) => c.id === "beamRowActionsColumn")?.sticky;

      it("isn't sticky by default", async () => {
        // Given an actions column without a pin
        const api = new GridTableApiImpl<Row>();
        await render(
          <GridTable<Row>
            api={api}
            columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit] } })]}
            rows={actionRows}
          />,
        );
        // Then it isn't sticky
        expect(sticky(api)).toBeUndefined();
      });

      it("sticks to the right when sticky is set", async () => {
        // Given an actions column that asks to be sticky
        const api = new GridTableApiImpl<Row>();
        const columns = [nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit] }, sticky: true })];
        await render(<GridTable<Row> api={api} columns={columns} rows={actionRows} />);
        // Then it sticks to the right
        expect(sticky(api)).toBe("right");
      });

      it("sticks to the right when pinnable is set, even without sticky", async () => {
        // Given an actions column that pins data rows
        const api = new GridTableApiImpl<Row>();
        const columns = [
          nameColumn,
          valueColumn,
          rowActionsColumn<Row>({ pinnable: ["data"], data: { actions: [edit] } }),
        ];
        await render(<GridTable<Row> api={api} columns={columns} rows={actionRows} />);
        // Then the column sticks to the right
        expect(sticky(api)).toBe("right");
      });
    });

    it("sizes the column for 3 buttons unless it has a w", async () => {
      // Given one action per row
      const api = new GridTableApiImpl<Row>();
      const width = () => api.tableState.columns.find((c) => c.id === "beamRowActionsColumn")?.w;
      const r = await render(
        <GridTable<Row>
          api={api}
          columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit] } })]}
          rows={actionRows}
        />,
      );
      // Then the column still fits 3 buttons, the gaps between them and the cell padding
      expect(width()).toBe("116px");
      // When the column is given its own w
      await r.rerender(
        <GridTable<Row>
          api={api}
          columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit] }, w: "200px" })]}
          rows={actionRows}
        />,
      );
      // Then the table keeps it
      expect(width()).toBe("200px");
    });

    it("sizes the column for the pin and the menu on phone-sized screens", async () => {
      // Given a phone-sized screen
      setViewport("sm");
      const api = new GridTableApiImpl<Row>();
      await render(
        <GridTable<Row>
          api={api}
          columns={[nameColumn, valueColumn, rowActionsColumn<Row>({ data: { actions: [edit] } })]}
          rows={actionRows}
        />,
      );
      // Then the column fits 2 buttons
      expect(api.tableState.columns.find((c) => c.id === "beamRowActionsColumn")?.w).toBe("84px");
    });

    it("doesn't add an actions column without a rowActionsColumn", async () => {
      // Given a table without one
      const r = await render(<GridTable<Row> columns={[nameColumn, valueColumn]} rows={actionRows} />);
      // Then each row only has its content columns
      expect(cell(r, 1, 2)).toBeUndefined();
    });
  });

  describe("companion rows", () => {
    const insetSeparator = `inset 0 -1px 0 ${maybeCssVar(Tokens.SurfaceSeparator)}`;

    it("renders a trailing companion under its owning row at full column width", async () => {
      // Given a data row with trailing companion content and a following data row
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <div data-testid="companionMessage">Review matches</div>,
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then the companion sits directly under the owning row, before the next data row
      expect(cell(r, 1, 0)).toHaveTextContent("foo");
      expect(r.companion_1).toBeInTheDocument();
      expect(r.companionMessage).toHaveTextContent("Review matches");
      expect(cell(r, 3, 0)).toHaveTextContent("bar");
      // And the companion cell spans all columns
      expect(cell(r, 2, 0).style.getPropertyValue("--width")).toContain("+");
      // And the companion is flush under the owning row, with 16px before the next row
      expect(cell(r, 2, 0)).toHaveStyle({ paddingTop: "0px", paddingBottom: "16px" });
    });

    it("transfers the row separator from parent to a trailing companion", async () => {
      // Given a trailing companion between two data rows
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <span>Companion</span>,
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then the parent row has no bottom separator
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: "none" });
      expect(cell(r, 1, 1)).toHaveStyle({ boxShadow: "none" });
      // And the companion row carries the separator between row groups
      expect(cell(r, 2, 0)).toHaveStyle({ boxShadow: insetSeparator });
    });

    it("applies last-row styling to the trailing companion when it is the final body row", async () => {
      // Given a single data row whose trailing companion is the last body entry
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <span>Last companion</span>,
            },
          ]}
        />,
      );

      // Then the parent is not the last body row (no bottom separator)
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: "none" });
      // And the companion receives last-row styling (no bottom separator)
      expect(cell(r, 2, 0)).toHaveStyle({ boxShadow: "none" });
    });

    it("applies rowStyles background to the companion row", async () => {
      // Given a data row with a companion and a row background via rowStyles
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rowStyles={{
            data: {
              rowCss: Css.bgRed300.$,
              cellCss: (row) => (row.data.value === 1 ? Css.bgRed300.$ : {}),
            },
          }}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <span>Note</span>,
            },
          ]}
        />,
      );

      // Then the parent cells get the background color
      expect(cell(r, 1, 0)).toHaveStyle({ backgroundColor: Palette.Red300 });
      // And the companion row and cell get the same background color
      expect(r.companion_1).toHaveStyle({ backgroundColor: Palette.Red300 });
      expect(cell(r, 2, 0)).toHaveStyle({ backgroundColor: Palette.Red300 });
    });

    it("hoists a companion into the pinned section with its parent row", async () => {
      // Given a body row with a companion, between two other data rows
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <GridTable<Row>
          api={api}
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "foo", value: 1 } },
            {
              kind: "data",
              id: "2",
              data: { name: "bar", value: 2 },
              companion: () => <span data-testid="pinnedCompanion">Pinned note</span>,
            },
            { kind: "data", id: "3", data: { name: "zaz", value: 3 } },
          ]}
        />,
      );

      // When the owning row is pinned
      act(() => api.pinRow("2"));

      // Then the companion moves with its parent into the pinned section
      expect(cell(r, 1, 0)).toHaveTextContent("bar");
      expect(r.companion_2).toBeInTheDocument();
      expect(r.pinnedCompanion).toHaveTextContent("Pinned note");
      // And the remaining body rows stay in place
      expect(cell(r, 3, 0)).toHaveTextContent("foo");
      expect(cell(r, 4, 0)).toHaveTextContent("zaz");
    });

    it("renders a leading companion above its owning row", async () => {
      // Given a data row with a leading companion and a following data row
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: {
                position: "leading",
                content: () => <div data-testid="leadingCompanion">Above</div>,
              },
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then the companion renders above the owning row
      expect(r.companion_1).toBeInTheDocument();
      expect(r.leadingCompanion).toHaveTextContent("Above");
      expect(cell(r, 2, 0)).toHaveTextContent("foo");
      expect(cell(r, 3, 0)).toHaveTextContent("bar");
      // And the companion is flush against the owning row, with 16px above it
      expect(cell(r, 1, 0)).toHaveStyle({ paddingTop: "16px", paddingBottom: "0px" });
    });

    it("keeps the row separator on the parent when the companion is leading", async () => {
      // Given a leading companion followed by another data row
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: {
                position: "leading",
                content: () => <span>Above</span>,
              },
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then the leading companion has no bottom separator (flush against the parent)
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: "none" });
      // And the parent row owns the separator before the next data row
      expect(cell(r, 2, 0)).toHaveStyle({ boxShadow: insetSeparator });
    });

    it("defaults object-form companion config to trailing placement", async () => {
      // Given an object-form companion without an explicit position
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: { content: () => <div data-testid="objectCompanion">Note</div> },
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then the companion renders under the owning row (trailing)
      expect(cell(r, 1, 0)).toHaveTextContent("foo");
      expect(r.companion_1).toBeInTheDocument();
      expect(r.objectCompanion).toHaveTextContent("Note");
      expect(cell(r, 3, 0)).toHaveTextContent("bar");
    });

    it("sticks companion content to document-scroll chrome inset by layout gutters", async () => {
      // Given a companion inside a document-scroll table with column gutters
      const r = await render(
        <DocumentScrollLayoutProvider>
          <GridTable<Row>
            columnGutter
            columns={[nameColumn, valueColumn]}
            rows={[
              simpleHeader,
              {
                kind: "data",
                id: "1",
                data: { name: "foo", value: 1 },
                companion: () => <span>Note</span>,
              },
            ]}
          />
        </DocumentScrollLayoutProvider>,
      );

      // Then the companion content is wrapped in a sticky chrome container aligned to the layout gutters
      expect(r.companion_chrome).toBeInTheDocument();
      expect(r.companion_chrome.style.getPropertyValue("--left")).toContain("12px");
    });

    it("groups parent and companion in one row group for shared hover in div mode", async () => {
      // Given a trailing companion followed by another data row, with a link so hover applies
      const r = await render(
        <GridTable<Row>
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <span>Companion</span>,
              onClick: "/detail",
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 }, onClick: "/detail" },
          ]}
        />,
        withRouter(),
      );

      // Then parent and companion share a row group wrapper, separate from the next row
      expect(r.companion_1.parentElement).toBe(row(r, 1).parentElement);
      expect(row(r, 3).parentElement).not.toBe(r.companion_1.parentElement);
      expect(r.companion_1.parentElement).toHaveClass("beam-row-hover");
    });

    it("groups parent and companion in one tbody per row group in table mode", async () => {
      // Given a table-mode row with a companion, followed by another row
      const r = await render(
        <GridTable<Row>
          as="table"
          columns={[nameColumn, valueColumn]}
          rows={[
            simpleHeader,
            {
              kind: "data",
              id: "1",
              data: { name: "foo", value: 1 },
              companion: () => <span>Companion</span>,
            },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />,
      );

      // Then parent and companion share one tbody, and the next row has its own
      expect(r.companion_1.closest("tbody")).toBe(row(r, 1).closest("tbody"));
      expect(row(r, 3).closest("tbody")).not.toBe(r.companion_1.closest("tbody"));
      expect(row(r, 1).closest("table")!.querySelectorAll("tbody")).toHaveLength(2);
    });

    it("removes a companion when rerendered with the same data and companion undefined", async () => {
      // Given a stable data object on a row with a trailing companion
      const data = { name: "foo", value: 1 };
      function Harness({ companion }: { companion?: GridDataRow<Row>["companion"] }) {
        return (
          <GridTable<Row>
            columns={[nameColumn, valueColumn]}
            rows={[
              simpleHeader,
              { kind: "data", id: "1", data, companion },
              { kind: "data", id: "2", data: { name: "bar", value: 2 } },
            ]}
          />
        );
      }
      const r = await render(<Harness companion={() => <span>Note</span>} />);
      expect(r.companion_1).toBeInTheDocument();
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: "none" });
      // When the same data is passed with no companion
      await r.rerender(<Harness />);
      // Then the companion is gone and the parent separator is restored
      expect(r.query.companion_1).toBeNull();
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: insetSeparator });
    });

    it("reevaluates a function companion when its observables change", async () => {
      // Given a companion that reads a MobX box
      const pending = observable.box(true);
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        {
          kind: "data",
          id: "1",
          data: { name: "foo", value: 1 },
          companion: () => (pending.get() ? <span>Note</span> : undefined),
        },
        { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      ];
      const r = await render(<GridTable<Row> columns={[nameColumn, valueColumn]} rows={rows} />);
      expect(r.companion_1).toBeInTheDocument();
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: "none" });
      // When the observable flips without rebuilding rows
      act(() => pending.set(false));
      // Then the companion is gone and the parent separator is restored
      expect(r.query.companion_1).toBeNull();
      expect(cell(r, 1, 0)).toHaveStyle({ boxShadow: insetSeparator });
    });

    it("updates function companion content when its observables change", async () => {
      // Given companion content that reads a MobX box
      const message = observable.box("Hello");
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        {
          kind: "data",
          id: "1",
          data: { name: "foo", value: 1 },
          companion: { content: () => <span>{message.get()}</span> },
        },
      ];
      const r = await render(<GridTable<Row> columns={[nameColumn, valueColumn]} rows={rows} />);
      expect(r.companion_1).toHaveTextContent("Hello");
      // When the observable flips without rebuilding rows
      act(() => message.set("Goodbye"));
      // Then the companion text updates
      expect(r.companion_1).toHaveTextContent("Goodbye");
    });
  });

  describe("column sizes", () => {
    it("as=virtual defaults to fr widths", () => {
      expect(calcColumnSizes([{ id: "c1" }, { id: "c2" }], undefined, undefined, []).join(" ")).toEqual(
        "((100% - 0% - 0px) * (1 / 2)) ((100% - 0% - 0px) * (1 / 2))",
      );
    });

    it("as=virtual treats numbers as fr", () => {
      expect(calcColumnSizes([{ w: 1 }, { w: 2 }] as any, undefined, undefined, []).join(" ")).toEqual(
        "((100% - 0% - 0px) * (1 / 3)) ((100% - 0% - 0px) * (2 / 3))",
      );
    });

    it("as=virtual accepts percentages", () => {
      expect(calcColumnSizes([{ w: "10%" }, { w: 2 }] as any, undefined, undefined, []).join(" ")).toEqual(
        "10% ((100% - 10% - 0px) * (2 / 2))",
      );
    });

    it("as=virtual rejects relative units", () => {
      expect(() => calcColumnSizes([{ w: "auto" }] as any, undefined, undefined, []).join(" ")).toThrow(
        "Beam Table column width definition only supports px, percentage, or fr units",
      );
    });

    it("as=virtual with both px and default", () => {
      expect(
        calcColumnSizes(
          [{ w: "200px" }, { w: "100px" }, { w: "10%" }, { w: "20%" }, { w: 2 }, {}] as any,
          undefined,
          undefined,
          [],
        ).join(" "),
      ).toEqual("200px 100px 10% 20% ((100% - 30% - 300px) * (2 / 3)) ((100% - 30% - 300px) * (1 / 3))");
    });

    it("returns expandedColumns value if is a number and column is currently expanded", () => {
      expect(
        calcColumnSizes([{ id: "c1", w: "10%", expandedWidth: "300px" }, { w: 2 }] as any, undefined, undefined, [
          "c1",
        ]).join(" "),
      ).toEqual("300px ((100% - 0% - 300px) * (2 / 2))");
    });

    it("expands content width when fr mw mins and % columns exceed measured table width", () => {
      // Given columns whose mw mins and % widths exceed a narrow probe width.
      // Select and collapse aren't layout columns; their width is added onto the name column.
      const columns = getExpandTestColumns();
      const tableWidth = 643;

      // When the row may be wider than the probe
      const { contentWidth } = calcColumnLayout(
        toLayoutColumns(columns),
        tableWidth,
        undefined,
        [],
        undefined,
        true,
        firstContentControlPx(columns),
      );

      // Then the resolved content width expands beyond the probe
      expect(contentWidth).toBe(675);
    });

    it("does not floor content width at the probe when fixed columns sum narrower", () => {
      // Given fixed px columns totaling less than the measured probe (TableExample-like)
      const columns = Array.from({ length: 10 }, (_, i) => ({
        id: `col${i}`,
        header: () => `Header ${i + 1}`,
        data: () => `Cell ${i + 1}`,
        w: "100px",
      })) as GridColumnWithId<any>[];
      const tableWidth = 1012;

      // When the row may be wider than the probe
      const { contentWidth } = calcColumnLayout(columns, tableWidth, undefined, [], undefined, true);

      // Then content width follows the column sum, not the probe
      expect(contentWidth).toBe(1000);
    });

    it("does not expand content width on the legacy column layout path", () => {
      // Given columns that would expand when the row may exceed the probe
      const columns = getLegacyGateColumns();
      const layout = toLayoutColumns(columns);
      const tableWidth = 643;

      // When the row must fit the probe
      const legacy = calcColumnLayout(
        layout,
        tableWidth,
        undefined,
        [],
        undefined,
        false,
        firstContentControlPx(columns),
      );

      // Then content width stays at the probe and column sizes match a single calcColumnSizes pass
      expect(legacy.contentWidth).toBe(643);
      expect(legacy.columnSizes).toEqual(
        calcColumnSizes(layout, tableWidth, undefined, [], undefined, firstContentControlPx(columns)),
      );
    });

    it("sums column widths to probe width when layout gutters are injected", () => {
      const tableWidth = 800;
      const columns = assignDefaultColumnIds(
        withColumnGutters([collapseColumn<Row>(), selectColumn<Row>(), nameColumn, { ...valueColumn, w: 2 }]),
      );

      const { columnSizes } = calcColumnLayout(columns, tableWidth, undefined, [], undefined, true);

      expect(sumColumnSizesPx(columnSizes, tableWidth)).toBe(tableWidth);
      expect(columnSizes[0]).toBe("12px");
      expect(columnSizes[columnSizes.length - 1]).toBe("12px");
    });

    function getExpandTestColumns() {
      return [
        collapseColumn(),
        selectColumn(),
        column({ id: "name", mw: "200px" }),
        column({ id: "value", mw: "100px" }),
        column({ id: "status", w: "20%", mw: "100px" }),
        column({ id: "priority", mw: "80px" }),
        actionColumn({ id: "action", w: "100px", mw: "80px" }),
      ] as GridColumnWithId<any>[];
    }

    function getLegacyGateColumns() {
      return [
        collapseColumn(),
        selectColumn(),
        column({ id: "name", mw: "200px" }),
        column({ id: "status", w: "20%", mw: "100px" }),
        actionColumn({ id: "action", w: "100px", mw: "80px" }),
      ] as GridColumnWithId<any>[];
    }
  });

  it("injects layout gutter columns when columnGutter is enabled in document-scroll layout", async () => {
    const api = new GridTableApiImpl();
    await render(
      <DocumentScrollLayoutProvider>
        <GridTable
          api={api}
          columnGutter
          columns={[collapseColumn(), selectColumn(), { header: () => "Name", data: () => "a", id: "name" }]}
          rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a" } }]}
        />
      </DocumentScrollLayoutProvider>,
    );

    expect(api.getVisibleColumnIds()[0]).toBe(layoutGutterLeftColumnId);
    expect(api.getVisibleColumnIds().at(-1)).toBe(layoutGutterRightColumnId);
  });

  it("pins layout gutters to match sticky left/right columns", () => {
    // Given columns with sticky left and sticky right
    const columns = withColumnGutters([
      selectColumn<Row>({ sticky: "left" }),
      nameColumn,
      { ...valueColumn, sticky: "right" },
    ]);

    // Then the left gutter sticks with the left columns, and the right gutter with the right
    expect(columns[0].id).toBe(layoutGutterLeftColumnId);
    expect(columns[0].sticky).toBe("left");
    expect(columns[columns.length - 1].id).toBe(layoutGutterRightColumnId);
    expect(columns[columns.length - 1].sticky).toBe("right");
  });

  it("does not pin layout gutters when no columns are sticky", () => {
    // Given columns with no sticky sides
    const columns = withColumnGutters([selectColumn<Row>(), nameColumn, valueColumn]);

    // Then neither gutter is sticky
    expect(columns[0].sticky).toBeUndefined();
    expect(columns[columns.length - 1].sticky).toBeUndefined();
  });

  it("injects layout gutter columns when columnGutter is set outside a document-scroll layout", async () => {
    const api = new GridTableApiImpl();
    await render(
      <GridTable
        api={api}
        columnGutter
        columns={[collapseColumn(), selectColumn(), { header: () => "Name", data: () => "a", id: "name" }]}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a" } }]}
      />,
    );

    expect(api.getVisibleColumnIds()[0]).toBe(layoutGutterLeftColumnId);
    expect(api.getVisibleColumnIds().at(-1)).toBe(layoutGutterRightColumnId);
  });

  it("uses min(100%, content width) for the document-scroll width probe", async () => {
    // Given a document-scroll table
    const r = await render(
      <DocumentScrollLayoutProvider>
        <GridTable
          columns={[
            { id: "name", header: () => "Name", data: ({ name }: Data) => name },
            { id: "value", header: () => "Value", data: ({ value }: Data) => value },
          ]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "foo", value: 1 } },
            { kind: "data", id: "2", data: { name: "bar", value: 2 } },
          ]}
        />
      </DocumentScrollLayoutProvider>,
    );

    // Then the probe caps at the padded content width while still honoring a narrower parent via min(100%, …)
    expect(r.gridTable_probe).toHaveStyle({
      width: `min(100%, ${documentScrollContentWidth()})`,
      minWidth: "0px",
    });
  });

  it("uses plain 100% width for the probe outside document-scroll layout", async () => {
    // Given a nested-scroll table
    const r = await render(
      <GridTable
        columns={[
          { id: "name", header: () => "Name", data: ({ name }: Data) => name },
          { id: "value", header: () => "Value", data: ({ value }: Data) => value },
        ]}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "foo", value: 1 } },
          { kind: "data", id: "2", data: { name: "bar", value: 2 } },
        ]}
      />,
    );

    // Then the probe fills its container instead of capping at document-scroll chrome
    expect(r.gridTable_probe).toHaveStyle({ width: "100%" });
  });

  it("throws error if column min-width definition is set with a non-px value", async () => {
    // Given a column with an invalid `mw` value, then the render will fail
    await expect(
      render(
        <GridTable
          columns={[{ header: () => "Name", data: "Test", mw: "fit-content" }]}
          rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 3 } }]}
        />,
      ),
    ).rejects.toThrow("Beam Table column minWidth definition only supports pixel units");
  });

  it("accepts pixel values for column min-width definition", async () => {
    // Given a column with an valid `mw` percentage value, then the render will succeed.
    const r = await render(
      <GridTable
        columns={[{ header: () => "Name", data: "Test", mw: "100px" }]}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 3 } }]}
      />,
    );
    expect(r.gridTable).toBeTruthy();
  });

  it("can handle onClick for rows", async () => {
    // Given each data row has an onClick
    const onClick = vi.fn();
    const r = await render(<GridTable columns={columns} rows={withRowOnClick((row) => () => onClick(row.id))} />);
    // When clicking foo's row
    click(cell(r, 1, 0));
    // Then foo's onClick fires
    expect(onClick.mock.calls).toEqual([["1"]]);
  });

  it("does not apply the row hover class to rows without an onClick", async () => {
    // Given a table without a row-level action
    // When rendered
    const r = await render(<GridTable {...{ columns, rows }} />);
    // Then data rows do not get the hover class
    expect(row(r, 1)).not.toHaveClass("beam-row-hover");
    expect(row(r, 1).parentElement).not.toHaveClass("beam-row-hover");
  });

  it("applies the row hover class to rows that link somewhere", async () => {
    // Given a table whose data rows link somewhere
    // When rendered
    const r = await render(<GridTable columns={columns} rows={withRowOnClick(() => "/detail")} />, withRouter());
    // Then the row group gets the hover class (body rows are wrapped in RowGroup)
    expect(row(r, 1).parentElement).toHaveClass("beam-row-hover");
  });

  it("applies row hover class when onClick is set", async () => {
    // Given a table with an onClick row action
    // When rendered
    const r = await render(<GridTable columns={columns} rows={withRowOnClick(() => noop)} />);
    // Then the row group gets the hover class
    expect(row(r, 1).parentElement).toHaveClass("beam-row-hover");
  });

  it("can omit onClick for columns", async () => {
    // Given rows that each have an onClick
    const onClick = vi.fn();
    const actionRows = withRowOnClick(() => onClick);
    // And a table where one columns omits wrapping the action
    const r = await render(
      <GridTable columns={[{ ...columns[0], wrapAction: false }, columns[1]]} rows={actionRows} />,
    );
    // When clicking on both columns
    click(cell(r, 1, 0));
    click(cell(r, 1, 1));
    // Then the action is performed only once
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("can omit the row link for columns", async () => {
    // Given rows that each have a link
    const linkRows = withRowOnClick(() => "https://www.homebound.com");
    // And a table where one columns omits wrapping the action
    const r = await render(
      <GridTable columns={[{ ...columns[0], wrapAction: false }, columns[1]]} rows={linkRows} />,
      withRouter(),
    );
    // Then expect that only one column is wrapped in an anchor tag
    expect(cell(r, 1, 0).tagName).toBe("DIV");
    expect(cell(r, 1, 1).tagName).toBe("A");
  });

  it("leaves a cell with its own onClick out of the row link", async () => {
    // Given a link on every data row
    const linkRows = withRowOnClick(() => "/row");
    // And a name column whose cells link somewhere else
    const linkColumn: GridColumn<Row> = { ...nameColumn, data: ({ name }) => ({ content: name, onClick: "/cell" }) };
    // When rendered
    const r = await render(<GridTable columns={[linkColumn, valueColumn]} rows={linkRows} />, withRouter());
    // Then the linked cell isn't wrapped in the row link, so the links don't nest
    expect(cell(r, 1, 0).tagName).toBe("DIV");
    expect(r.getByText("foo")).toHaveAttribute("href", "/cell");
    // And the other cells still link to the row
    expect(cell(r, 1, 1).tagName).toBe("A");
  });

  it("leaves a cell with its own onClick out of the row onClick", async () => {
    // Given an onClick on every data row
    const rowOnClick = vi.fn();
    const actionRows = withRowOnClick(() => rowOnClick);
    // And a name column whose cells have their own onClick
    const cellOnClick = vi.fn();
    const buttonColumn: GridColumn<Row> = {
      ...nameColumn,
      data: ({ name }) => ({ content: name, onClick: cellOnClick }),
    };
    const r = await render(<GridTable columns={[buttonColumn, valueColumn]} rows={actionRows} />);
    // When clicking the cell's button
    click(r.getByText("foo"));
    // Then only the cell's onClick fires
    expect(cellOnClick).toHaveBeenCalledTimes(1);
    expect(rowOnClick).not.toHaveBeenCalled();
  });

  it("can omit the row link for a single cell", async () => {
    // Given a link on every data row
    const linkRows = withRowOnClick(() => "/row");
    // And a name column where only foo's cell opts out
    const mixedColumn: GridColumn<Row> = {
      ...nameColumn,
      data: ({ name }) => (name === "foo" ? { content: name, wrapAction: false } : name),
    };
    // When rendered
    const r = await render(<GridTable columns={[mixedColumn]} rows={linkRows} />, withRouter());
    // Then foo's cell isn't wrapped in the row link
    expect(cell(r, 1, 0).tagName).toBe("DIV");
    // And bar's cell, in the same column, still is
    expect(cell(r, 2, 0).tagName).toBe("A");
  });

  it("can omit onClick for a single cell", async () => {
    // Given an onClick on every data row
    const onClick = vi.fn();
    const actionRows = withRowOnClick((row) => () => onClick(row.id));
    // And a name column where only foo's cell opts out
    const mixedColumn: GridColumn<Row> = {
      ...nameColumn,
      data: ({ name }) => (name === "foo" ? { content: name, wrapAction: false } : name),
    };
    const r = await render(<GridTable columns={[mixedColumn]} rows={actionRows} />);
    // When clicking both cells in the column
    click(cell(r, 1, 0));
    click(cell(r, 2, 0));
    // Then only bar's row fires
    expect(onClick.mock.calls).toEqual([["2"]]);
  });

  it("can handle onClick for GridCellContent", async () => {
    const onClick = vi.fn();
    // Given a table with an onClick specified GridCellContent
    const nameColumn: GridColumn<Row> = {
      header: () => "Name",
      data: ({ name }) => ({ content: name, onClick: name === "button" ? onClick : name }),
    };
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "button", value: 1 } },
      { kind: "data", id: "2", data: { name: "https://www.homebound.com", value: 2 } },
      { kind: "data", id: "3", data: { name: "/testPath", value: 3 } },
    ];
    // When rendered
    const r = await render(<GridTable rows={rows} columns={[nameColumn]} />, {});
    // Then expect the cell with a callback function to be a button
    click(r.getByText("button"));
    // And can be clicked
    expect(onClick).toHaveBeenCalledTimes(1);
    // And onClick properties with a string value should be applied as the 'href' value
    expect(r.getByText("https://www.homebound.com")).toHaveAttribute("href", "https://www.homebound.com");
    expect(r.getByText("/testPath")).toHaveAttribute("href", "/testPath");
  });

  it("displays a custom fallback if only a header", async () => {
    const fallbackMessage = "No special rows found";
    const r = await render(<GridTable {...{ columns, rows: [simpleHeader], fallbackMessage }} />);
    expect(row(r, 1)).toHaveTextContent(fallbackMessage);
  });

  it("displays a default fallback if only a header", async () => {
    const r = await render(<GridTable {...{ columns, rows: [simpleHeader] }} />);
    expect(r.firstElement).toHaveTextContent("No rows found.");
  });

  it("replaces the table with emptyState when there are no data rows", async () => {
    // Given a table with only a header row and an emptyState prop
    const r = await render(
      <GridTable
        {...{ columns, rows: [simpleHeader] }}
        emptyState={{ title: "No product offerings found", description: "Try adjusting your search or filters." }}
      />,
    );

    // Then the empty state is shown instead of the table
    expect(r.gridTableEmptyState_title).toHaveTextContent("No product offerings found");
    expect(r.gridTableEmptyState_description).toHaveTextContent("Try adjusting your search or filters.");
    expect(r.query.gridTable).toBeNull();
  });

  it("renders emptyState illustration when provided", async () => {
    // Given a table with only a header row and an emptyState illustration
    const r = await render(
      <GridTable
        {...{ columns, rows: [simpleHeader] }}
        emptyState={{ title: "No documents found", illustration: <svg /> }}
      />,
    );

    // Then the illustration is shown with the title
    expect(r.gridTableEmptyState_illustration).toBeInTheDocument();
    expect(r.gridTableEmptyState_title).toHaveTextContent("No documents found");
  });

  it("renders emptyState actions when provided", async () => {
    // Given a table with only a header row and emptyState actions
    const onClear = vi.fn();
    const r = await render(
      <GridTable
        {...{ columns, rows: [simpleHeader] }}
        emptyState={{
          title: "No rows found",
          actions: <button data-testid="clearFilters" onClick={onClear} />,
        }}
      />,
    );

    // When the empty state action is clicked
    click(r.clearFilters);

    // Then the action handler is called
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("shows data rows instead of emptyState when rows exist", async () => {
    // Given a table with data rows and an emptyState prop
    const r = await render(<GridTable {...{ columns, rows }} emptyState={{ title: "No product offerings found" }} />);

    // Then the table shows data rows instead of the empty state
    expect(r.query.gridTableEmptyState_title).toBeNull();
    expect(cell(r, 1, 0)).toHaveTextContent("foo");
  });

  it("keeps the same width probe while the empty state shows", async () => {
    // Given a table with an emptyState that starts with data rows
    const r = await render(<GridTable {...{ columns, rows }} emptyState={{ title: "No product offerings found" }} />);
    const probe = r.gridTable_probe;

    // When the rows filter down to nothing and come back
    await r.rerender(
      <GridTable {...{ columns, rows: [simpleHeader] }} emptyState={{ title: "No product offerings found" }} />,
    );
    expect(r.gridTableEmptyState_title).toBeInTheDocument();
    await r.rerender(<GridTable {...{ columns, rows }} emptyState={{ title: "No product offerings found" }} />);

    // Then the probe is still the element the resize observer is watching
    expect(r.gridTable_probe).toBe(probe);
  });

  it("holds off pinning sticky-left fr columns until the table is measured", async () => {
    // Given two sticky-left fr columns
    const stickyColumns: GridColumn<Row>[] = [
      { ...nameColumn, w: "1fr", sticky: "left" },
      { ...valueColumn, w: "1fr", sticky: "left" },
    ];
    const r = await render(<GridTable columns={stickyColumns} rows={rows} />);
    // Then before measuring, the second column isn't offset by the first column's calc() width
    expect(cell(r, 1, 1)).not.toHaveStyle({ position: "sticky" });

    // When the probe measures the table
    Object.defineProperty(r.gridTable_probe, "clientWidth", { configurable: true, value: 400 });
    act(() => void window.dispatchEvent(new Event("resize")));

    // Then the second column pins flush against the first column's px width
    expect(cell(r, 1, 1)).toHaveStyle({ position: "sticky" });
    expect(getComputedStyle(cell(r, 1, 1)).getPropertyValue("--left")).toContain("200px");
  });

  it("displays an info message", async () => {
    const infoMessage = "Too many rows";
    const r = await render(<GridTable {...{ columns, rows, infoMessage }} />);
    expect(r.firstElement).toHaveTextContent(infoMessage);
  });

  it("can filter by string values", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(<GridTable filter={"bar"} {...{ columns, rows }} />);
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("bar");
    expect(row(r, 2)).toBeUndefined();
  });

  it("can filter by string content values", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const nameColumn: GridColumn<Row> = {
      header: () => "Name",
      data: ({ name }) => ({ content: name }),
    };
    const r = await render(<GridTable filter={"bar"} columns={[nameColumn]} rows={rows} />);
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("bar");
    expect(row(r, 2)).toBeUndefined();
  });

  it("can filter by numeric values", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(<GridTable filter={"2"} {...{ columns, rows }} />);
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("bar");
    expect(row(r, 2)).toBeUndefined();
  });

  it("can filter and treat space as 'and'", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 2 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(<GridTable filter={"bar 2"} {...{ columns, rows }} />);
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("bar");
    expect(row(r, 2)).toBeUndefined();
  });

  it("treats filtering by empty string as no filter", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(<GridTable filter={""} {...{ columns, rows }} />);
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("foo");
    expect(cell(r, 2, 0)).toHaveTextContent("bar");
  });

  it("can filter by GridCellContent values", async () => {
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
    ];
    const r = await render(
      <GridTable<Row>
        filter={"bar"}
        {...{
          columns: [
            {
              header: "Name",
              data: ({ name }) => ({ content: <div>{name}</div>, value: name }),
            },
          ],
          rows,
        }}
      />,
    );
    expect(cell(r, 0, 0)).toHaveTextContent("Name");
    expect(cell(r, 1, 0)).toHaveTextContent("bar");
    expect(row(r, 2)).toBeUndefined();
  });

  it("can filter child rows", async () => {
    // Given a parent that won't match the filter
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "1",
        data: { name: "p1" },
        children: [
          // And one child does match the filter
          { kind: "child", id: "p1c1", data: { name: "child foo" } },
          // And the other does not
          { kind: "child", id: "p1c2", data: { name: "child bar" } },
        ],
      },
    ];
    // When we filter by 'foo'
    const r = await render(<GridTable filter="foo" columns={nestedColumns} rows={rows} />);
    // Then we show the header
    expect(cell(r, 0, 1)).toHaveTextContent("Name");
    // And the parent that had a child that matched
    expect(cell(r, 1, 1)).toHaveTextContent("p1");
    // And the child that matched
    expect(cell(r, 2, 1)).toHaveTextContent("foo");
    // And that's it
    expect(row(r, 3)).toBeUndefined();
  });

  it("filtering with match on parent row also shows nested children", async () => {
    // Given a table that can apply a filter and two parents with children.
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "filter child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "filter child p1c2" } },
        ],
      },
      {
        ...{ kind: "parent", id: "p2", data: { name: "parent 2" } },
        children: [
          { kind: "child", id: "p2c1", data: { name: "filter child p2c1" } },
          { kind: "child", id: "p2c2", data: { name: "child p2c2" } },
        ],
      },
    ];
    // applying filter to get parent 1 (p1)
    const r = await render(<GridTable filter="parent 1" columns={nestedColumns} rows={rows} />);

    // Then we show the header
    expect(cell(r, 0, 1)).toHaveTextContent("Name");
    // And the parent that matched the filter
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    // And the children of the matched parent
    expect(cell(r, 2, 1)).toHaveTextContent("filter child p1c1");
    expect(cell(r, 3, 1)).toHaveTextContent("filter child p1c2");
    // And that's it
    expect(row(r, 4)).toBeUndefined();
  });

  it("can collapse parent rows", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    // And all three rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("grandchild p1c1g1");
    // When the parent is collapsed
    click(cell(r, 0, 0).children[0] as any);
    // Then only the parent row is still shown
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(row(r, 1)).toBeUndefined();
  });

  it("can collapse child rows", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    // And all three rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("grandchild p1c1g1");
    expectRenderedRows("p1", "p1c1", "p1c1g1");
    // When the child is collapsed
    click(cell(r, 1, 0).children[0] as any);
    // Then the parent and child rows are still shown
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    // But not the grandchild
    expect(row(r, 2)).toBeUndefined();
    // Only the child row re-renders because it becomes the last visible body row
    // and receives inline last-row styling.
    expectRenderedRows("p1c1");
  });

  it("can collapse all", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    // And all three rows are initially rendered
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 3, 1)).toHaveTextContent("grandchild p1c1g1");

    // When we collapse all
    click(cell(r, 0, 0).children[0] as any);
    // Then the parent is shown as collapsed
    expect(row(r, 1)).toBeDefined();
    // And children/grandchildren are not shown
    expect(row(r, 2)).toBeUndefined();

    // And when we re-open all
    click(cell(r, 0, 0).children[0] as any);
    // Then all rows are shown
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 3, 1)).toHaveTextContent("grandchild p1c1g1");
  });

  it("can collapse using api", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }

    const r = await render(<Test />);
    // And all three rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("grandchild p1c1g1");
    expectRenderedRows("p1", "p1c1", "p1c1g1");
    // When the child is collapsed
    act(() => api.current!.toggleCollapsedRow(rows[0].children![0].id));
    // Then the parent and child rows are still shown
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    // But not the grandchild
    expect(row(r, 2)).toBeUndefined();
    // Only the child row re-renders because it becomes the last visible body row
    // and receives inline last-row styling.
    expectRenderedRows("p1c1");
  });

  it("can check if row is collapsed via api", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }

    const r = await render(<Test />);
    // And all three rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("grandchild p1c1g1");
    expectRenderedRows("p1", "p1c1", "p1c1g1");
    // When the child is collapsed
    act(() => api.current!.toggleCollapsedRow(rows[0].children![0].id));
    // Then isCollapsed for this row should be true
    expect(api.current!.isCollapsedRow(rows[0].children![0].id)).toBeTruthy();
    // Only the child row re-renders because it becomes the last visible body row
    // and receives inline last-row styling.
    expectRenderedRows("p1c1");
  });

  it("can access all visible rows", async () => {
    // Given a header and two rows
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
    ];
    // When we render them
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }
    const r = await render(<Test />);
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c1");
    // Then the API get can get rows back
    expect(api.current!.getVisibleRows()).toEqual([rows[0], rows[1], rows[1].children?.[0]]);
    // And it can also return kinds
    expect(api.current!.getVisibleRows("child")).toEqual([rows[1].children?.[0]]);
  });

  it("can access visible child rows", async () => {
    // Given a parent with two children
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "child p1c2" } },
        ],
      },
    ];
    // And a column where the parent counts the number of visible children
    const columns: GridColumn<NestedRow>[] = [
      ...nestedColumns,
      {
        totals: emptyCell,
        header: emptyCell,
        parent: (data, { api }) => api.getVisibleChildren("child").length,
        child: emptyCell,
        grandChild: emptyCell,
      },
    ];
    const r = await render(<GridTable<NestedRow> columns={columns} rows={rows} />);
    // And both child rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c2");
    // Then we show the number of children
    expect(cell(r, 0, 2)).toHaveTextContent("2");
    // When the 1st child is filtered out
    await r.rerender(<GridTable<NestedRow> columns={columns} rows={rows} filter="p1c2" />);
    // Then the parent and child row are still shown
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c2");
    // And the parent knows the number of visible children
    expect(cell(r, 0, 2)).toHaveTextContent("1");
    // And when the parent matches the filter
    await r.rerender(<GridTable<NestedRow> columns={columns} rows={rows} filter="parent" />);
    // Then the parent knows both children are shown again
    expect(cell(r, 0, 2)).toHaveTextContent("2");
  });

  it("can access selected child rows", async () => {
    // Given a parent with two children
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "child p1c2" } },
        ],
      },
    ];
    // And a column where the parent counts the selected children
    const columns: GridColumn<NestedRow>[] = [
      ...nestedColumns,
      {
        totals: emptyCell,
        header: emptyCell,
        parent: (data, { api }) => api.getSelectedChildren("child").length,
        child: emptyCell,
        grandChild: emptyCell,
      },
    ];
    const r = await render(<GridTable<NestedRow> columns={columns} rows={rows} />);
    // And both child rows are initially rendered
    expect(cell(r, 0, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 1, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c2");
    // Then we show no children are selected
    expect(cell(r, 0, 2)).toHaveTextContent("0");
    // When we select the 1st child
    click(r.select_1);
    // Then the parent renders the number of selected children
    expect(cell(r, 0, 2)).toHaveTextContent("1");
  });

  it("persists collapse", async () => {
    const tableIdentifier = "gridTableTest";
    // Given that parent 2 is set to collapsed in local storage
    sessionStorage.setItem(tableIdentifier, JSON.stringify(["p2", "p2c1"]));
    // And two parents with a child each
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "parent 1" },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
      {
        kind: "parent",
        id: "p2",
        data: { name: "parent 2" },
        children: [{ kind: "child", id: "p2c1", data: { name: "child p2c1" } }],
      },
    ];

    // When we render the table with the persistCollapse prop set
    const r = await render(
      <GridTable<NestedRow> columns={nestedColumns} rows={rows} persistCollapse={tableIdentifier} />,
    );
    // Then the header is shown
    expect(row(r, 0)).toBeDefined();
    // And Child of parent 1 is shown
    expect(row(r, 2)).toBeDefined();
    // And Parent 2 is collapsed
    expect(row(r, 4)).toBeUndefined();

    // Unset local storage
    sessionStorage.setItem(tableIdentifier, "");
  });

  it("updates collapse state in header when collapsing and expanding the parent rows", async () => {
    // Given two parents with a child each
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "parent 1" },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
      {
        kind: "parent",
        id: "p2",
        data: { name: "parent 2" },
        children: [{ kind: "child", id: "p2c1", data: { name: "child p2c1" } }],
      },
    ];

    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);

    // Then the rows are all initially expanded state
    expect(r.collapse_0.textContent).toBe("-");
    expect(r.collapse_1.textContent).toBe("-");
    expect(r.collapse_2.textContent).toBe("-");

    // When we close the parent rows
    click(r.collapse_1);
    click(r.collapse_2);

    // Then expect the header and parent row collapse toggles are in the 'collapsed' state
    expect(r.collapse_0.textContent).toBe("+");
    expect(r.collapse_1.textContent).toBe("+");
    expect(r.collapse_2.textContent).toBe("+");

    // And when we open the parent rows back up
    click(r.collapse_1);
    click(r.collapse_2);

    // Then expect the header and parent row collapse toggles are in the 'expanded' state
    expect(r.collapse_0.textContent).toBe("-");
    expect(r.collapse_1.textContent).toBe("-");
    expect(r.collapse_2.textContent).toBe("-");
  });

  it("can toggle the header state after parent rows have been collapsed", async () => {
    // Given two parents with a child each
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "parent 1" },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
      {
        kind: "parent",
        id: "p2",
        data: { name: "parent 2" },
        children: [{ kind: "child", id: "p2c1", data: { name: "child p2c1" } }],
      },
    ];

    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);

    // When we close one of the parent rows
    click(r.collapse_1);
    // And then click the header collapse toggle
    click(r.collapse_0);

    // Then expect the header and parent row collapse toggles are in the 'collapsed' state
    expect(r.collapse_0.textContent).toBe("+");
    expect(r.collapse_1.textContent).toBe("+");
    expect(r.collapse_2.textContent).toBe("+");
  });

  it("shows the header as collapsed when all parent rows load collapsed", async () => {
    // Given two parents with a child each, both initially collapsed
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "parent 1" },
        initCollapsed: true,
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
      {
        kind: "parent",
        id: "p2",
        data: { name: "parent 2" },
        initCollapsed: true,
        children: [{ kind: "child", id: "p2c1", data: { name: "child p2c1" } }],
      },
    ];

    const r = await render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);

    // Then the header toggle matches the collapsed parents
    expect(r.collapse_0.textContent).toBe("+");
    // And a single click on it expands everything
    click(r.collapse_0);
    expect(r.collapse_0.textContent).toBe("-");
    expect(r.collapse_1.textContent).toBe("-");
    expect(r.collapse_2.textContent).toBe("-");
  });

  it("can select all", async () => {
    // Given a parent with a child and grandchild
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }

    const r = await render(<Test />);
    // And all three rows are initially rendered
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 3, 1)).toHaveTextContent("grandchild p1c1g1");

    // When we select all
    click(cellAnd(r, 0, 1, "select"));
    // Then all rows are shown as selected
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();
    expect(cellAnd(r, 2, 1, "select")).toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).toBeChecked();
    // And the api can fetch them
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c1g1"]);
    expect(api.current!.getSelectedRowIds("child")).toEqual(["p1c1"]);
    expect(api.current!.getSelectedRows()).toEqual([rows[1], rows[1].children![0], rows[1].children![0].children![0]]);
    expect(api.current!.getSelectedRows("child")).toEqual([rows[1].children![0]]);

    // And when we unselect all
    click(cellAnd(r, 0, 1, "select"));
    // Then all rows are shown as unselected
    expect(cellAnd(r, 0, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 1, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 2, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).not.toBeChecked();
    // And they are no longer selected
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("can select all with disabled children", async () => {
    // Given a parent with two children
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "child p1c1" } },
          // And the 2nd one is disabled
          { kind: "child", id: "p1c2", data: { name: "child p1c2" }, selectable: false },
        ],
      },
    ];

    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }
    const r = await render(<Test />);

    // And all three rows are initially rendered
    expect(cell(r, 1, 1)).toHaveTextContent("parent 1");
    expect(cell(r, 2, 1)).toHaveTextContent("child p1c1");
    expect(cell(r, 3, 1)).toHaveTextContent("child p1c2");

    // When we select all
    click(cellAnd(r, 0, 1, "select"));
    // Then the 'All', Parent, and 1st child rows are shown as selected
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();
    expect(cellAnd(r, 2, 1, "select")).toBeChecked();
    // But the 2nd child is not
    expect(cellAnd(r, 3, 1, "select")).toBeDisabled();
    // And the api can fetch them
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1"]);
    expect(api.current!.getSelectedRowIds("child")).toEqual(["p1c1"]);

    // And when we unselect all
    click(cellAnd(r, 0, 1, "select"));
    // Then all rows are shown as unselected
    expect(cellAnd(r, 0, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 1, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 2, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).not.toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).toBeDisabled();
    // And they are no longer selected
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("fires props.onSelect", async () => {
    // Given a parent with a child
    const actions: string[] = [];
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
    ];
    function Test() {
      const onSelect: OnRowSelect<NestedRow> = {
        parent: (data, isSelected, { row }) => {
          actions.push(`${row.kind} ${data.name} ${isSelected}`);
        },
        child: (data, isSelected, { row }) => {
          actions.push(`${row.kind} ${data.name} ${isSelected}`);
        },
      };
      return <GridTable<NestedRow> columns={nestedColumns} rows={rows} onRowSelect={onSelect} />;
    }
    const r = await render(<Test />);
    // When we select all
    click(cellAnd(r, 0, 1, "select"));
    // Then all rows are shown as selected
    expect(actions).toEqual(["parent parent 1 true", "child child p1c1 true"]);
    // And when we unselect all
    click(cellAnd(r, 0, 1, "select"));
    // Then they are unselected
    expect(actions).toEqual([
      "parent parent 1 true",
      "child child p1c1 true",
      "parent parent 1 false",
      "child child p1c1 false",
    ]);
  });

  it("getSelectedRows can see update rows", async () => {
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
    const _columns = [selectColumn<Row>(), ...columns];

    // Given a component using a useComputed against getSelectedRows
    function Test({ rows }: { rows: GridDataRow<Row>[] }) {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      const selectedNames = useComputed(() => {
        return _api
          .getSelectedRows("data")
          .map((r) => r.data.name)
          .join(",");
      }, [_api]);
      return (
        <div>
          <div data-testid="selectedNames">{selectedNames}</div>
          <GridTable<Row> api={_api} columns={_columns} rows={rows} />
        </div>
      );
    }

    const r = await render(<Test rows={rows} />);
    click(r.select_1);
    // And selected rows is initially calc-d
    expect(r.selectedNames.textContent).toEqual("foo");
    // When we re-render with an updated row
    await r.rerender(<Test rows={[rows[0], { kind: "data", id: "1", data: { name: "foo2", value: 1 } }, rows[2]]} />);
    // Then selected computed sees the new value
    expect(r.selectedNames.textContent).toEqual("foo2");
    // And the table value is updated as expected
    expect(cell(r, 1, 0)).toHaveTextContent("foo2");
  });

  it("getSelectedRows doesn't fire if data has not changed", async () => {
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
    const _columns = [selectColumn<Row>(), ...columns];
    let computedCount = 0;

    // Given a component using a useComputed against getSelectedRows
    function Test({ rows }: { rows: GridDataRow<Row>[] }) {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      const selectedNames = useComputed(() => {
        computedCount++;
        return _api
          .getSelectedRows("data")
          .map((r) => r.data.name)
          .join(",");
      }, [_api]);
      return (
        <div>
          <div data-testid="selectedNames">{selectedNames}</div>
          <GridTable<Row> api={_api} columns={_columns} rows={rows} />
        </div>
      );
    }
    // And the initial render has computed
    const r = await render(<Test rows={rows} />);
    expect(computedCount).toBe(1);
    // And the user has selected one row
    click(r.select_1);
    // And selected rows is initially calc-d
    expect(r.selectedNames.textContent).toEqual("foo");
    expect(computedCount).toBe(2);
    // When we re-render with the different row literals, but stable data
    await r.rerender(
      <Test
        rows={[
          rows[0],
          { kind: "data", id: "1", data: rows[1].data as any },
          { kind: "data", id: "2", data: rows[2].data as any },
        ]}
      />,
    );
    // Then we didn't recompute
    expect(computedCount).toBe(2);
  });

  it("getSelectedRowsId doesn't fire if data has changed but not ids", async () => {
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
    const _columns = [selectColumn<Row>(), ...columns];
    let computedCount = 0;

    // Given a component using a useComputed against getSelectedRowIds
    function Test({ rows }: { rows: GridDataRow<Row>[] }) {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      const selectedIds = useComputed(() => {
        computedCount++;
        return _api.getSelectedRowIds("data").join(",");
      }, [_api]);
      return (
        <div>
          <div data-testid="selectedIds">{selectedIds}</div>
          <GridTable<Row> api={_api} columns={_columns} rows={rows} />
        </div>
      );
    }
    // And the initial render has computed
    const r = await render(<Test rows={rows} />);
    expect(computedCount).toBe(1);
    // And the user has selected one row
    click(r.select_1);
    // And selected rows is initially calc-d
    expect(r.selectedIds.textContent).toEqual("1");
    expect(computedCount).toBe(2);
    // When we re-render with the different row literals and different data literals
    await r.rerender(
      <Test
        rows={[
          rows[0],
          { kind: "data", id: "1", data: { name: "foo", value: 1 } },
          { kind: "data", id: "2", data: { name: "bar", value: 2 } },
        ]}
      />,
    );
    // Then we didn't recompute
    expect(r.selectedIds.textContent).toEqual("1");
    expect(computedCount).toBe(2);
  });

  it("can select rows via api", async () => {
    // Given a table with selectable rows
    const rows: GridDataRow<NestedRow>[] = [simpleHeader, { kind: "parent", id: "p1", data: { name: "parent 1" } }];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<NestedRow>();
      api.current = _api;
      return <GridTable<NestedRow> api={_api} columns={nestedColumns} rows={rows} />;
    }

    await render(<Test />);
    // And the row is not selected
    expect(api.current!.getSelectedRowIds()).toEqual([]);
    // When selecting the row via the API
    act(() => api.current!.selectRow("p1"));
    // Then the row is now selected
    expect(api.current!.getSelectedRowIds()).toEqual(["p1"]);

    // And when deselecting the row via the API
    act(() => api.current!.selectRow("p1", false));
    // Then the row is not selected
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("only returns selected visible rows", async () => {
    // Given a parent with a child and grandchildren
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [
              { kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } },
              { kind: "grandChild", id: "p1c1g2", data: { name: "grandchild p1c1g2" } },
            ],
          },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with filtering and selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);

    // And selecting all rows
    click(cellAnd(r, 0, 1, "select"));
    // Then every row should be returned.
    expect(api.current!.getSelectedRows()).toEqual([
      rows[1],
      rows[1].children![0],
      rows[1].children![0].children![0],
      rows[1].children![0].children![1],
    ]);
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c1g1", "p1c1g2"]);

    // And when applying a filter
    type(r.filter, "p1c1g2");
    // Then expect all rows are still returned as selected
    expect(api.current!.getSelectedRows()).toEqual([
      rows[1],
      rows[1].children![0],
      rows[1].children![0].children![0],
      rows[1].children![0].children![1],
    ]);
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c1g1", "p1c1g2"]);
  });

  it("sets the selected state of the parent row as checked when all children are not selectable", async () => {
    // Given a table that has a parent row and two non-selectable children rows
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "Group 1" },
        children: [
          { kind: "child", id: "p1c1", selectable: false, data: { name: "Non-Selectable Child 1" } },
          { kind: "child", id: "p1c2", selectable: false, data: { name: "Non-Selectable Child 2" } },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    const r = await render(<TestFilterAndSelect rows={rows} api={api} />);

    // When triggering all rows as selected
    click(cellAnd(r, 0, 1, "select"));
    // Then expect the header row to be checked
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
    // And expect the parent row to be the only row selected since all children are not selectable
    expect(api.current!.getSelectedRowIds()).toEqual(["p1"]);
  });

  it("selects parent rows and selectable children when some children are not selectable", async () => {
    // Given a table that has two parent rows
    // - One with no selectable children rows and one with selectable and non-selectable children rows
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "p1",
        data: { name: "Group 1" },
        children: [
          // Parent with non-selectable children
          { kind: "child", id: "p1c1", selectable: false, data: { name: "Non-Selectable Child 1" } },
          { kind: "child", id: "p1c2", selectable: false, data: { name: "Non-Selectable Child 2" } },
        ],
      },
      {
        kind: "parent",
        id: "p2",
        data: { name: "Group 2" },
        children: [
          // Parent with selectable and non-selectable children
          { kind: "child", id: "p2c1", data: { name: "Selectable Child 1" } },
          { kind: "child", id: "p2c2", selectable: false, data: { name: "Non-Selectable Child 3" } },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    const r = await render(<TestFilterAndSelect rows={rows} api={api} />);

    // When triggering all rows as selected
    click(cellAnd(r, 0, 1, "select"));
    // Then expect the header row to be checked
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
    // And expect both parent rows to be selected, along with the selectable child row
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p2", "p2c1"]);
  });

  it("sets the selected state of the header row as checked when all children are not selectable", async () => {
    // Given a table that has a header row and two non-selectable children rows
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        kind: "child",
        id: "c1",
        data: { name: "Child 1" },
        selectable: false,
      },
      {
        kind: "child",
        id: "c2",
        data: { name: "Child 2" },
        selectable: false,
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    const r = await render(<TestFilterAndSelect rows={rows} api={api} />);

    // When triggering all rows as selected
    click(cellAnd(r, 0, 1, "select"));
    // Then expect the header row to be checked
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
    // And expect there to be no selected rows since all children are not selectable
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("renders the header as checked", async () => {
    // Given a parent
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with filtering and selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);
    // Then the header should not be checked
    expect(cellAnd(r, 0, 1, "select")).not.toBeChecked();
    // Nor indeterminate
    expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "false");
  });

  it("re-derives parent row selected state", async () => {
    // Given a parent with children
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "child p1c2" } },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with filtering and selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);

    // And selecting one of the child rows
    click(cellAnd(r, 3, 1, "select"));

    // Then the Header and Parent rows should have the `indeterminate` checked value
    expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true");
    expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");

    // And when applying a filter to hide non-selected child rows
    type(r.filter, "p1 c2");
    // Then the header and parents should flip to fully checked
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();
    expect(cellAnd(r, 0, 1, "select")).toBeChecked();
  });

  it("only selects visible rows", async () => {
    // Given a parent with a child and grandchildren
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [
              { kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } },
              { kind: "grandChild", id: "p1c1g2", data: { name: "grandchild p1c1g2" } },
            ],
          },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with filtering and selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);
    // And filtering without any rows selected
    type(r.filter, "p1c1g2");
    // And selecting the parent row
    click(cellAnd(r, 1, 1, "select"));
    // Then expect all rows should be checked
    expect(cellAnd(r, 0, 1, "select")).toBeChecked(); // Header
    expect(cellAnd(r, 1, 1, "select")).toBeChecked(); // Parent
    expect(cellAnd(r, 2, 1, "select")).toBeChecked(); // Child
    expect(cellAnd(r, 3, 1, "select")).toBeChecked(); // Grandchild

    // When removing the filter to show all rows.
    type(r.filter, "");

    // Then expect the parent rows to have updated based on the row status
    expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true"); // Header
    expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true"); // Parent
    expect(cellAnd(r, 2, 1, "select")).toHaveAttribute("data-indeterminate", "true"); // Child
    expect(cellAnd(r, 3, 1, "select")).not.toBeChecked(); // Grandchild - reintroduced by clearing filter.
    expect(cellAnd(r, 4, 1, "select")).toBeChecked(); // Grandchild
  });

  it("only selects non-disabled rows", async () => {
    // Given three rows with a header
    const _rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "Tony Stark", value: 1 } },
      { kind: "data", id: "2", selectable: false, data: { name: "Natasha Romanova", value: 2 } },
      { kind: "data", id: "3", data: { name: "Thor Odinson", value: 3 } },
    ];
    const _columns = [selectColumn<Row>(), ...columns];
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };

    // and a component using a useComputed against getSelectedRows
    function Test() {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      const selectedNames = useComputed(() => {
        return _api
          .getSelectedRows("data")
          .map((r) => r.data.name)
          .join(",");
      }, [_api]);
      return (
        <div>
          <div data-testid="selectedNames">{selectedNames}</div>
          <GridTable<Row> api={_api} columns={_columns} rows={_rows} />
        </div>
      );
    }

    // When table is rendered
    const r = await render(<Test />);

    // Then select toggle for row 2 is disabled
    expect(r.select_2).toBeDisabled();

    // When selecting the header row select toggle
    click(r.select_0);

    // Then row id 2 is not selected as it's disabled
    expect(api.current!.getSelectedRowIds()).toEqual(["1", "3"]);
    // and selected rows does not include row 2 as it's disabled
    expect(r.selectedNames).toHaveTextContent("Tony Stark,Thor Odinson");
  });

  it("deselects a selected row when it becomes unselectable", async () => {
    // Given two selectable rows
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "Tony Stark", value: 1 } },
      { kind: "data", id: "2", data: { name: "Natasha Romanova", value: 2 } },
    ];
    const _columns = [selectColumn<Row>(), ...columns];
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
    function Test({ rows }: { rows: GridDataRow<Row>[] }) {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      return <GridTable<Row> api={_api} columns={_columns} rows={rows} />;
    }
    const r = await render(<Test rows={rows} />);
    // And both are selected
    click(r.select_0);
    expect(api.current!.getSelectedRowIds()).toEqual(["1", "2"]);
    // When row 2 becomes unselectable
    const newRows = [rows[0], rows[1], { ...rows[2], selectable: false as const }];
    r.rerender(<Test rows={newRows} />);
    // Then it is deselected
    expect(api.current!.getSelectedRowIds()).toEqual(["1"]);
    expect(r.select_2).not.toBeChecked();
  });

  it("keeps the selected state of rows with disableSelection", async () => {
    // Given a selected row and an unselected row with selection disabled, and a regular row
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", disableSelection: true, initSelected: true, data: { name: "Tony Stark", value: 1 } },
      { kind: "data", id: "2", disableSelection: true, data: { name: "Natasha Romanova", value: 2 } },
      { kind: "data", id: "3", data: { name: "Thor Odinson", value: 3 } },
    ];
    const _columns = [selectColumn<Row>(), ...columns];
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
    function Test({ rows }: { rows: GridDataRow<Row>[] }) {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      return <GridTable<Row> api={_api} columns={_columns} rows={rows} />;
    }
    const r = await render(<Test rows={rows} />);
    // Then both checkboxes are disabled and row 1 is checked
    expect(r.select_1).toBeDisabled();
    expect(r.select_1).toBeChecked();
    expect(r.select_2).toBeDisabled();
    expect(r.select_2).not.toBeChecked();
    // When selecting all via the header
    click(r.select_0);
    // Then only the regular row's selected state changed
    expect(api.current!.getSelectedRowIds()).toEqual(["1", "3"]);
    expect(r.select_0).toBeChecked();
    // And when the table clears the selections
    r.rerender(<Test rows={rows.map((row) => ({ ...row }))} />);
    act(() => api.current!.clearSelections());
    // Then row 1 is still selected
    expect(api.current!.getSelectedRowIds()).toEqual(["1"]);
    expect(r.select_0).not.toBeChecked();
  });

  it("can deselect all rows via 'clearSelections' api method", async () => {
    // Given a parent with children
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "child p1c2" } },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);
    // And selecting the header row
    click(cellAnd(r, 0, 1, "select"));
    // Then expect all rows should selected
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c2"]);
    // When using the api to clear the selected rows
    act(() => api.current!.clearSelections());
    // Then all rows should be deselected
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("sets the selected state of the group row as expected when children are collapsed", async () => {
    // Given a table that can apply a filter and three parents with children.
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        // One parent where all children match the filter
        children: [
          { kind: "child", id: "p1c1", data: { name: "filter child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "filter child p1c2" } },
        ],
      },
      {
        ...{ kind: "parent", id: "p2", data: { name: "parent 2" } },
        // A second parent where only one child matches the filter
        children: [
          { kind: "child", id: "p2c1", data: { name: "filter child p2c1" } },
          { kind: "child", id: "p2c2", data: { name: "child p2c2" } },
        ],
      },
      {
        // A third parent that matches the filter, but no children match the filter
        ...{ kind: "parent", id: "p3", data: { name: "filter parent 3" } },
        children: [{ kind: "child", id: "p3c1", data: { name: "child p3c1" } }],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    const r = await render(<TestFilterAndSelect rows={rows} api={api} />);

    // When triggering all rows as selected
    click(cellAnd(r, 0, 1, "select"));
    // Then expect all rows should selected
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c2", "p2", "p2c1", "p2c2", "p3", "p3c1"]);

    // When collapsing all rows
    click(cellAnd(r, 0, 0, "collapse"));
    // Then expect each group row to persist the selected stated
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();
    expect(cellAnd(r, 2, 1, "select")).toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).toBeChecked();

    // And all rows are still returned by the API
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c2", "p2", "p2c1", "p2c2", "p3", "p3c1"]);

    // When applying a filter
    type(r.filter, "filter");
    // Then each group rows selected state should reflect the children that match the filter
    expect(cellAnd(r, 2, 1, "select")).toBeChecked();
    expect(cellAnd(r, 3, 1, "select")).toBeChecked();
    // because the parent matches the filter, and the child was selected, the new behavior shows the nested children of matched parent, child should keep selected
    // expect(cellAnd(r, 4, 1, "select")).toBeChecked();
    // And the API reflects the expected selected states
    expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1", "p1c2", "p2", "p2c1", "p2c2", "p3", "p3c1"]);
  });

  // it can switch between partially checked to checked depending on applied filter
  it("can switch between partially checked to checked depending on applied filter", async () => {
    // Given a table that can apply a filter and a parent row with one child will match the filter
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [
          { kind: "child", id: "p1c1", data: { name: "filter child p1c1" } },
          { kind: "child", id: "p1c2", data: { name: "child p1c2" } },
        ],
      },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    const r = await render(<TestFilterAndSelect rows={rows} api={api} />);

    // When selecting the row that matches the filter
    click(cellAnd(r, 2, 1, "select"));
    // Then expect only the selected row to be returned
    expect(api.current!.getSelectedRowIds()).toEqual(["p1c1"]);
    // And the group row to be partially checked
    expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");

    // When collapsing all rows
    click(cellAnd(r, 0, 0, "collapse"));
    // Then expect each group row to persist the selected stated
    expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");

    // When applying a filter
    type(r.filter, "filter");
    // Then the group row's selected state should reflect the children that match the filter
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();

    // When removing the filter
    type(r.filter, "");
    // Then the group row's selected state should be back to partially checked
    expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");
  });

  it("treats parents with no children as selectable", async () => {
    // Given a parent
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      // And they define children as an empty list
      { kind: "parent", id: "p1", data: { name: "parent 1" }, children: [] },
    ];
    const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
    // When rendering a GridTable with filtering and selectable rows
    const r = await render(<TestFilterAndSelect api={api} rows={rows} />);
    // When we select the parent row
    click(cellAnd(r, 1, 1, "select"));
    // Then it's checked
    expect(cellAnd(r, 1, 1, "select")).toBeChecked();
  });

  describe("matchesFilter", () => {
    it("is case insensitive", () => {
      expect(matchesFilter("Foo", "foO")).toBeTruthy();
    });

    it("matches on substring", () => {
      expect(matchesFilter("Some Foo Bar", "foO")).toBeTruthy();
    });
  });

  describe("as 'table'", () => {
    it("renders as <table>", async () => {
      const { baseElement } = await render(<GridTable as="table" columns={[nameColumn, valueColumn]} rows={rows} />);
      expect(baseElement.querySelector("table")).toBeTruthy();
      expect(baseElement.querySelector("thead")).toBeTruthy();
      expect(baseElement.querySelector("th")).toBeTruthy();
      // One tbody per body row (header stays in thead)
      expect(baseElement.querySelectorAll("tbody")).toHaveLength(2);
      expect(baseElement.querySelector("tr")).toBeTruthy();
      expect(baseElement.querySelector("td")).toBeTruthy();
    });
  });

  it("can look up row locations", async () => {
    // Given three rows
    const r1 = { kind: "data", id: "r:1", data: { name: "one", value: 1 } } as const;
    const r2 = { kind: "data", id: "r:2", data: { name: "two", value: 2 } } as const;
    const r3 = { kind: "data", id: "r:3", data: { name: "thr", value: 3 } } as const;
    const rows: GridDataRow<Row>[] = [r1, r2, r3];
    const api = new GridTableApiImpl<Row>();
    // A pretend MutableRefObject
    const rowLookup: MutableRefObject<GridRowLookup<Row> | undefined> = { current: undefined };
    await render(<GridTable<Row> api={api} columns={columns} rows={rows} rowLookup={rowLookup} />);
    expect(api.getAdjacentRows(r1)).toMatchObject({ next: r2, data: { next: r2 } });
    expect(api.getAdjacentRows(r2)).toMatchObject({ prev: r1, next: r3, data: { prev: r1, next: r3 } });
    expect(api.getAdjacentRows(r3)).toMatchObject({ prev: r2, data: { prev: r2 } });
    // And the deprecated rowLookup still delegates to the api
    expect(rowLookup.current!.lookup(r2)).toMatchObject({ prev: r1, next: r3 });
  });

  it("can look up filtered row locations", async () => {
    // Given rows that have the same kind, but have some-big/some-small values
    const r1 = { kind: "data", id: "r:1", data: { name: "one", value: 1 } } as const;
    const r2 = { kind: "data", id: "r:2", data: { name: "two", value: 2_000 } } as const;
    const r3 = { kind: "data", id: "r:3", data: { name: "thr", value: 3 } } as const;
    const r4 = { kind: "data", id: "r:4", data: { name: "fur", value: 4_000 } } as const;
    const r5 = { kind: "data", id: "r:5", data: { name: "fiv", value: 5 } } as const;
    const rows: GridDataRow<Row>[] = [r1, r2, r3, r4, r5];
    const api = new GridTableApiImpl<Row>();
    await render(<GridTable<Row> api={api} columns={columns} rows={rows} />);
    // When the page does a lookup for only "small value" rows
    const result = api.getAdjacentRows(r3, (r) => r.kind === "data" && !!r.data.value && r.data.value < 10);
    // Then we ignored r2 and r4
    expect(result).toMatchObject({ prev: r1, next: r5, data: { prev: r1, next: r5 } });
  });

  it("can look up row locations and be kind-aware", async () => {
    const p1 = { kind: "parent" as const, id: "p1", data: { name: "parent 1" } };
    const p1c1 = { kind: "child" as const, id: "p1c1", parentIds: ["p1"], data: { name: "child p1c1" } };
    const p2 = { kind: "parent" as const, id: "p2", data: { name: "parent 2" } };
    const p2c1 = { kind: "child" as const, id: "p2c1", parentIds: ["p2"], data: { name: "child p2c1" } };
    const rows: GridDataRow<NestedRow>[] = [simpleHeader, p1, p1c1, p2, p2c1];

    const api = new GridTableApiImpl<NestedRow>();
    await render(<GridTable<NestedRow> api={api} columns={nestedColumns} rows={rows} />);
    expect(api.getAdjacentRows(p1)).toMatchObject({
      next: p1c1,
      child: { next: p1c1 },
      parent: { next: p2 },
    });
    expect(api.getAdjacentRows(p1c1)).toMatchObject({
      next: p2,
      prev: p1,
      child: { next: p2c1 },
      parent: { prev: p1, next: p2 },
    });
    expect(api.getAdjacentRows(p2)).toMatchObject({
      next: p2c1,
      child: { prev: p1c1 },
      parent: { prev: p1 },
    });
    expect(api.getAdjacentRows(p2c1)).toMatchObject({
      prev: p2,
      child: { prev: p1c1 },
      parent: { prev: p2 },
    });
  });

  it("can look up row locations when only one row", async () => {
    // Given just one row
    const r1 = { kind: "data", id: "r:1", data: { name: "one", value: 1 } } as const;
    const rows: GridDataRow<Row>[] = [r1];
    // When we look it up
    const api = new GridTableApiImpl<Row>();
    await render(<GridTable<Row> api={api} columns={columns} rows={rows} />);
    // Then we get nothing back
    expect(api.getAdjacentRows(r1)).toMatchObject({ data: {} });
  });

  describe("infinite scroll", () => {
    it("appends new rows when onEndReached updates state", async () => {
      setRunningInJest();
      // Given a stateful Test component that appends rows when onEndReached fires
      const onEndReachedRef: MutableRefObject<((index: number) => void) | undefined> = { current: undefined };
      function Test() {
        const [data, setData] = useState([
          { kind: "data" as const, id: "1", data: { name: "row 1", value: 1 } },
          { kind: "data" as const, id: "2", data: { name: "row 2", value: 2 } },
        ]);
        const tableRows = useMemo(() => [simpleHeader, ...data], [data]);
        onEndReachedRef.current = useCallback((index: number) => {
          if (index === 0) return;
          setData((prev) => [
            ...prev,
            {
              kind: "data" as const,
              id: `${prev.length + 1}`,
              data: { name: `row ${prev.length + 1}`, value: prev.length + 1 },
            },
          ]);
        }, []);
        return (
          <GridTable
            as="virtual"
            columns={[nameColumn, valueColumn]}
            rows={tableRows}
            infiniteScroll={{ onEndReached: onEndReachedRef.current }}
          />
        );
      }
      const r = await render(<Test />);
      // When the table initially renders with 2 rows
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        | row 2 | 2     |
        "
      `);
      // And onEndReached fires (as Virtuoso's endReached would in production)
      act(() => {
        onEndReachedRef.current!(2);
      });
      // Then a new row is appended
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        | row 2 | 2     |
        | row 3 | 3     |
        "
      `);
    });

    it("supports async onEndReached and appends rows after resolving", async () => {
      setRunningInJest();
      let resolveLoad!: () => void;
      const onEndReachedRef: MutableRefObject<((index: number) => void | Promise<void>) | undefined> = {
        current: undefined,
      };
      function Test() {
        const [data, setData] = useState([{ kind: "data" as const, id: "1", data: { name: "row 1", value: 1 } }]);
        const tableRows = useMemo(() => [simpleHeader, ...data], [data]);
        onEndReachedRef.current = useCallback(async (index: number) => {
          if (index === 0) return;
          // Simulate an async fetch (e.g. fetchMore)
          await new Promise<void>((resolve) => {
            resolveLoad = resolve;
          });
          setData((prev) => [...prev, { kind: "data" as const, id: "2", data: { name: "row 2", value: 2 } }]);
        }, []);
        return (
          <GridTable
            as="virtual"
            columns={[nameColumn, valueColumn]}
            rows={tableRows}
            infiniteScroll={{ onEndReached: onEndReachedRef.current }}
          />
        );
      }
      const r = await render(<Test />);
      // When onEndReached fires and starts an async fetch
      // Note: the loading <Loader> footer is not assertable here — it lives inside renderVirtual,
      // which doesn't mount under setRunningInJest(). Integration tests cover that.
      void onEndReachedRef.current!(1);
      await wait();

      // Then rows are unchanged while the fetch is pending
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        "
      `);
      // When the fetch resolves
      resolveLoad();
      await wait();
      // Then the new row appears
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        | row 2 | 2     |
        "
      `);
    });

    it("stops fetching when hasNextPage is false", async () => {
      setRunningInJest();
      // Given a stateful component that guards fetches with hasNextPage (mirrors WithQueryTableInfiniteScroll story)
      const onEndReachedRef: MutableRefObject<((index: number) => void) | undefined> = { current: undefined };
      function Test() {
        const [data, setData] = useState([{ kind: "data" as const, id: "1", data: { name: "row 1", value: 1 } }]);
        const [hasNextPage, setHasNextPage] = useState(true);
        const tableRows = useMemo(() => [simpleHeader, ...data], [data]);
        onEndReachedRef.current = useCallback(
          (index: number) => {
            if (index === 0 || !hasNextPage) return;
            setData((prev) => [...prev, { kind: "data" as const, id: "2", data: { name: "row 2", value: 2 } }]);
            setHasNextPage(false);
          },
          [hasNextPage],
        );
        return (
          <GridTable
            as="virtual"
            columns={[nameColumn, valueColumn]}
            rows={tableRows}
            infiniteScroll={{ onEndReached: onEndReachedRef.current }}
          />
        );
      }
      const r = await render(<Test />);
      // When onEndReached fires the first time it loads the next page
      act(() => {
        onEndReachedRef.current!(1);
      });
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        | row 2 | 2     |
        "
      `);
      // When onEndReached fires again, hasNextPage is false so nothing changes
      act(() => {
        onEndReachedRef.current!(2);
      });
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value |
        | ----- | ----- |
        | row 1 | 1     |
        | row 2 | 2     |
        "
      `);
    });

    it("accepts endOffsetPx without error", async () => {
      setRunningInJest();
      // endOffsetPx controls Virtuoso's increaseViewportBy.bottom — only affects real scroll in production
      const r = await render(
        <GridTable
          as="virtual"
          columns={[nameColumn, valueColumn]}
          rows={rows}
          infiniteScroll={{ onEndReached: vi.fn(), endOffsetPx: 200 }}
        />,
      );
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name | Value |
        | ---- | ----- |
        | foo  | 1     |
        | bar  | 2     |
        "
      `);
    });
  });

  it("supports as=virtual in tests", async () => {
    // Given an application would call this in their setupTests/beforeEach
    setRunningInJest();
    // When the GridTable is rendered as=virtual
    const r = await render(<GridTable columns={[nameColumn, valueColumn]} rows={rows} as="virtual" />);
    // Then we can still assert against the content
    expect(cell(r, 1, 0)).toHaveTextContent("foo");
    expect(cell(r, 2, 0)).toHaveTextContent("bar");
  });

  it("as=virtual cannot use JSX directly content", async () => {
    // Given an application would call this in their setupTests/beforeEach
    setRunningInJest();
    // When the GridTable is rendered as=virtual
    const r = render(
      <GridTable<Row>
        columns={[
          {
            header: () => "Name",
            // And a column returns GridCellContent.content as directly JSX (with a sortable value)
            data: ({ name }) => ({ content: <div>{name}</div>, value: name }),
          },
        ]}
        // And the table is using client-side sorting
        sorting={{ on: "client" }}
        rows={rows}
        as="virtual"
      />,
    );
    // Then it fails b/c it would be too expensive
    await expect(r).rejects.toThrow(
      "GridTables with as=virtual & sortable columns should use functions that return JSX, instead of JSX",
    );
  });

  it("as=virtual can use JSX functions as content", async () => {
    // Given an application would call this in their setupTests/beforeEach
    setRunningInJest();
    // When the GridTable is rendered as=virtual
    const r = await render(
      <GridTable<Row>
        columns={[
          {
            header: () => "Name",
            // And a column returns GridCellContent.content a JSX function
            data: ({ name }) => ({ content: () => <div>{name}</div>, value: 1 }),
          },
        ]}
        // And the table is using client-side sorting
        sorting={{ on: "client" }}
        rows={rows}
        as="virtual"
      />,
    );
    // Then it rendered
    expect(cell(r, 1, 0)).toHaveTextContent("foo");
  });

  it("provides simpleDataRows", async () => {
    // Given a row that uses SimpleHeaderAndData
    type Row = SimpleHeaderAndData<{ value: number }>;
    // And also uses the simpleDataRows factory method
    const rows: GridDataRow<Row>[] = simpleDataRows([
      { id: "a:1", value: 1 },
      { id: "a:2", value: 2 },
    ]);
    const valueColumn: GridColumn<Row> = {
      header: "",
      // Then the column can accept both the value (not the GriDataRow) directly and the row id
      data: (v, { row }) => `id=${row.id} value=${v.value}`,
    };
    const r = await render(<GridTable columns={[valueColumn]} rows={rows} />);
    expect(cell(r, 1, 0)).toHaveTextContent("id=a:1 value=1");
    expect(cell(r, 2, 0)).toHaveTextContent("id=a:2 value=2");
  });

  it("simpleDataRows can accept undefined", async () => {
    // Given a row that uses SimpleHeaderAndData
    type Row = SimpleHeaderAndData<{ value: number }>;
    // And we don't have any data defined yet
    const rows: GridDataRow<Row>[] = simpleDataRows(undefined);
    // Then we still get back the header row
    expect(rows).toEqual([simpleHeader]);
  });

  it("can apply emptyCell to missing content", async () => {
    // Given the table with a specified emptyCell
    const r = await render(
      <GridTable<Row>
        columns={[nameColumn, valueColumn]}
        style={{ emptyCell: <>empty</> }}
        rows={[
          simpleHeader,
          // And some content is null, undefined, and empty strings
          { kind: "data", id: "1", data: { name: "", value: null } },
          { kind: "data", id: "2", data: { name: "a", value: undefined } },
          { kind: "data", id: "3", data: { name: "c", value: 1 } },
        ]}
      />,
    );
    // Then the cells with missing content have the `emptyCell` node applied.
    expect(cell(r, 1, 0).textContent).toBe("empty");
    expect(cell(r, 1, 1).textContent).toBe("empty");
    expect(cell(r, 2, 0).textContent).toBe("a");
    expect(cell(r, 2, 1).textContent).toBe("empty");
    expect(cell(r, 3, 0).textContent).toBe("c");
    expect(cell(r, 3, 1).textContent).toBe("1");
  });

  it("can show an actually empty cell using 'emptyCell' const", async () => {
    // Given the table with a column that defines the `kind: data` as an empty cell
    const nameColumn: GridColumn<Row> = { header: () => "Name", data: () => emptyCell };
    // And a table where the there is an `emptyCell` style specified
    const r = await render(
      <GridTable<Row>
        columns={[nameColumn, valueColumn]}
        style={{ emptyCell: <>empty</> }}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 1 } }]}
      />,
    );
    // Then the cell in this column should actually be empty
    expect(cell(r, 1, 0)).toBeEmptyDOMElement();
    expect(cell(r, 1, 1).textContent).toBe("1");
  });

  it("can use custom table test ids on cell helpers that support it", async () => {
    const r = await render(<GridTable id="customTestId" rows={rows} columns={columns} />);
    expect(cellOf(r, "customTestId", 0, 0).textContent).toBe("Name");
    expect(row(r, 0, "customTestId").textContent).toBe("NameValue");
  });

  it("does not blow up when rows have circular references", async () => {
    // Given rows that have a circular reference, i.e. from our GraphQL fragment factories
    const row1 = rows[1];
    (row1 as any).parent = row1;
    // Then we can still render
    await render(<GridTable rows={[row1]} columns={columns} />);
  });

  it("provides a per-row render count", async () => {
    const [header, row1, row2] = rows;
    const columns = [nameColumn];

    // Given a table is initially rendered with 1 row
    const r = await render(<GridTable columns={columns} rows={[header, row1]} />);
    // Then the 1st row was rendered once
    expect(row(r, 1).getAttribute("data-render")).toEqual("1");

    // And when we render a new row
    r.rerender(<GridTable columns={columns} rows={[header, row1, row2]} />);
    // Then the new row also rendered once
    expect(row(r, 2).getAttribute("data-render")).toEqual("1");
    // The original row re-renders once because it is no longer the last body row,
    // so inline last-row styles are removed from it.
    expect(row(r, 1).getAttribute("data-render")).toEqual("2");

    // And when the original does actually change
    const row1_changed: GridDataRow<Row> = { kind: "data", id: row1.id, data: { name: "one", value: 3 } };
    r.rerender(<GridTable columns={columns} rows={[header, row1_changed, row2]} />);
    // And the original row re-rendered again for the data change itself.
    expect(row(r, 1).getAttribute("data-render")).toEqual("3");
    // But the 2nd added row did not
    expect(row(r, 2).getAttribute("data-render")).toEqual("1");
  });

  it("memoizes rows based on the data attribute", async () => {
    const [header, row1, row2] = rows;
    const columns = [nameColumn];
    // Given a table is initially rendered with 2 rows
    const r = await render(<GridTable key="a" columns={columns} rows={[header, row1, row2]} />);
    // When we render with new rows but unchanged data values
    r.rerender(
      <GridTable
        key="a"
        columns={columns}
        rows={[
          header,
          { kind: "data", id: row1.id, data: row1.data as Data },
          { kind: "data", id: row2.id, data: row2.data as Data },
        ]}
      />,
    );
    // Then neither row was re-rendered
    expect(row(r, 1).getAttribute("data-render")).toEqual("1");
    expect(row(r, 2).getAttribute("data-render")).toEqual("1");
  });

  it("memoizes draggable rows based on the data attribute", async () => {
    const [header, row1, row2] = rows;
    const columns = [nameColumn];
    const dragAndDrop = { onDrop() {} };
    // Given a table is initially rendered with 2 rows
    const r = await render(
      <GridTable key="a" columns={columns} rows={[header, row1, row2]} dragAndDrop={dragAndDrop} />,
    );
    // When we render with new rows but unchanged data values
    r.rerender(
      <GridTable
        key="a"
        columns={columns}
        rows={[
          header,
          { kind: "data", id: row1.id, data: row1.data as Data },
          { kind: "data", id: row2.id, data: row2.data as Data },
        ]}
        dragAndDrop={dragAndDrop}
      />,
    );
    // Then neither row was re-rendered
    expect(row(r, 1).getAttribute("data-render")).toEqual("1");
    expect(row(r, 2).getAttribute("data-render")).toEqual("1");
  });

  it("reacts to setting activeRowId", async () => {
    // Given rows whose onClick makes them the active row
    const api = new GridTableApiImpl<Row>();
    const activeRows = withRowOnClick((row) => () => api.setActiveRowId(`${row.kind}_${row.id}`));

    // And a table initially rendered without an active row id
    const r = await render(
      <GridTable api={api} columns={columns} rows={activeRows} style={{ cellCss: Css.bgWhite.$ }} />,
    );
    // And the first row/cell has the default background color
    expect(cell(r, 1, 1)).toHaveStyle({ backgroundColor: Palette.White });

    // When clicking the cell
    click(cell(r, 1, 1));
    // Clear the hover state that jsdom applies after click, so the row's :hover > * rule
    // doesn't override the cell's active background color
    fireEvent.pointerLeave(cell(r, 1, 1));
    fireEvent.mouseLeave(row(r, 1));

    // Then the first row/cell has the 'active' background color
    expect(cell(r, 1, 1)).toHaveStyle({ backgroundColor: Palette.Blue50 });
  });

  it("does not shows cell border when 'cellHighlight' is not defined", async () => {
    // Given a table without cellHighlight defined
    const r = await render(<GridTable columns={columns} rows={rows} style={{ cellHighlight: false }} />);

    // When clicking a cell
    click(cell(r, 1, 1));

    // Then the cell does not have the highlight color.
    expect(cell(r, 1, 1)).not.toHaveStyle({
      boxShadow: `inset 0 0 0 1px ${maybeCssVar(Tokens.FocusRingInset)}`,
    });
  });

  it("shows cell border when 'cellHighlight' is defined", async () => {
    // Given a table without cellHighlight defined
    const r = await render(<GridTable columns={columns} rows={rows} style={{ cellHighlight: true }} />);

    // When clicking a cell
    click(cell(r, 1, 1));

    // Then the cell has the highlight color.
    expect(cell(r, 1, 1)).toHaveStyle({
      boxShadow: `inset 0 0 0 1px ${maybeCssVar(Tokens.FocusRingInset)}`,
    });
  });

  it("can render with rows with initCollapsed defined", async () => {
    // Given rows with multiple levels of nesting where one parent is initially collapsed and one child is initially collapsed
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" }, initCollapsed: true },
        children: [
          {
            ...{ kind: "child", id: "p1c1", data: { name: "child p1c1" } },
            children: [{ kind: "grandChild", id: "p1c1g1", data: { name: "grandchild p1c1g1" } }],
          },
        ],
      },
      {
        ...{ kind: "parent", id: "p2", data: { name: "parent 2" } },
        children: [
          {
            ...{ kind: "child", id: "p2c1", data: { name: "child p2c1" }, initCollapsed: true },
            children: [{ kind: "grandChild", id: "p2c1g1", data: { name: "grandchild p2c1g1" } }],
          },
        ],
      },
    ];

    // When initially rendering the table
    const r = await render(<GridTable columns={nestedColumns} rows={rows} />);

    // Then expect "parent 1" to be collapsed
    expect(cell(r, 1, 0).textContent).toBe("+");
    expect(cell(r, 1, 1).textContent).toBe("parent 1");
    // And "parent 2" to be expanded
    expect(cell(r, 2, 0).textContent).toBe("-");
    expect(cell(r, 2, 1).textContent).toBe("parent 2");
    // And "child p2c1" to be collapsed
    expect(cell(r, 3, 0).textContent).toBe("+");
    expect(cell(r, 3, 1).textContent).toBe("child p2c1");
  });

  it("respects initCollapsed on rows if persistCollapse is set but not yet stored", async () => {
    const tableIdentifier = "persistCollapse";
    // Given rows with a group row that is initially collapsed
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" }, initCollapsed: true },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
    ];

    // When initially rendering the table with a 'persistCollapse' value, but an associated local storage item has not been set
    const r = await render(<GridTable columns={nestedColumns} rows={rows} persistCollapse={tableIdentifier} />);

    // Then expect "parent 1" to be collapsed based on the GridDataRow property
    expect(cell(r, 1, 0).textContent).toBe("+");
    expect(cell(r, 1, 1).textContent).toBe("parent 1");

    // And the local storage value is initially set with the current state, including the header since every parent is collapsed
    expect(sessionStorage.getItem(tableIdentifier)).toBe('["header","keptGroup","p1"]');
  });

  it("ignores initCollapsed on rows if persistCollapse is set and available in sessionStorage", async () => {
    const tableIdentifier = "persistCollapse";
    // Given rows with a group row that is initially collapsed
    const rows: GridDataRow<NestedRow>[] = [
      simpleHeader,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" }, initCollapsed: true },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
    ];

    sessionStorage.setItem(tableIdentifier, "[]");

    // When initially rendering the table with a 'persistCollapse' value with an existing sessionStorage value
    const r = await render(<GridTable columns={nestedColumns} rows={rows} persistCollapse={tableIdentifier} />);

    // Then expect "parent 1" to not be collapsed
    expect(cell(r, 1, 0).textContent).toBe("-");
    expect(cell(r, 1, 1).textContent).toBe("parent 1");
    expect(cell(r, 2, 1).textContent).toBe("child p1c1");
  });

  it("can update table with new rows with initCollapsed set and updates sessionStorage with new values", async () => {
    // Given a table that can update its set of rows and persists its collapse state
    function TestComponent() {
      const [rows, setRows] = useState<GridDataRow<NestedRow>[]>(staticRows);
      return (
        <>
          <button onClick={() => setRows(initRows)} data-testid="initRows" />
          <button onClick={() => setRows(newRows)} data-testid="updateRows" />
          <GridTable
            columns={nestedColumns}
            rows={rows}
            persistCollapse={tableIdentifier}
            fallbackMessage="Loading..."
          />
        </>
      );
    }

    const tableIdentifier = "persistCollapse";
    const staticRows: GridDataRow<NestedRow>[] = [
      { kind: "totals" as const, id: "totals", data: undefined },
      simpleHeader,
    ];
    const initRows: GridDataRow<NestedRow>[] = [
      ...staticRows,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" }, initCollapsed: true },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
      {
        ...{ kind: "parent", id: "p2", data: { name: "parent 2" }, initCollapsed: true },
        children: [{ kind: "child", id: "p2c1", data: { name: "child p2c1" } }],
      },
    ];

    const newRows: GridDataRow<NestedRow>[] = [
      ...initRows,
      {
        ...{ kind: "parent", id: "p3", data: { name: "parent 3" }, initCollapsed: true },
        children: [{ kind: "child", id: "p3c1", data: { name: "child p3c1" } }],
      },
    ];

    // With the sessionStorage value differing from the initial row set.
    sessionStorage.setItem(tableIdentifier, "[]");

    // When rendering the table
    const r = await render(<TestComponent />);

    // Then expect the fallback message
    expect(cell(r, 2, 0).textContent).toBe("Loading...");

    // When initializing the first set of rows
    click(r.initRows);

    // Then expect "parent 1" and "parent 2" to be expanded, as their `initCollapsed` properties were ignored due to the sessionStorage
    expect(cell(r, 2, 0).textContent).toBe("-");
    expect(cell(r, 4, 0).textContent).toBe("-");

    // When expanding parent 2
    click(r.collapse_2);

    // Then expect parent 2 to now be expanded
    expect(cell(r, 4, 0).textContent).toBe("+");

    // When updating the set of rows
    click(r.updateRows);

    // Then expect "parent 1" to remain not collapsed
    expect(cell(r, 2, 0).textContent).toBe("-");
    // And parent 2 to remain expanded, as it was updated since the initial render
    expect(cell(r, 4, 0).textContent).toBe("+");
    // And parent 3, the newly added row, to be collapsed based on its `initCollapsed` prop
    expect(cell(r, 5, 0).textContent).toBe("+");

    // And the local storage value is updated with the current state
    expect(sessionStorage.getItem(tableIdentifier)).toBe('["keptGroup","p2","p3"]');
  });

  it("can lazily initialize table with collapsed rows", async () => {
    // Given a table that can update its set of rows
    function TestComponent() {
      const [rows, setRows] = useState<GridDataRow<NestedRow>[]>(staticRows);
      return (
        <>
          <button onClick={() => setRows(initRows)} data-testid="initRows" />
          <GridTable columns={nestedColumns} rows={rows} fallbackMessage="Loading..." />
        </>
      );
    }

    const staticRows: GridDataRow<NestedRow>[] = [
      { kind: "totals" as const, id: "totals", data: undefined },
      simpleHeader,
    ];
    const initRows: GridDataRow<NestedRow>[] = [
      ...staticRows,
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" }, initCollapsed: true },
        children: [{ kind: "child", id: "p1c1", data: { name: "child p1c1" } }],
      },
    ];

    // When rendering the table
    const r = await render(<TestComponent />);

    // Then expect the fallback message
    expect(cell(r, 2, 0).textContent).toBe("Loading...");

    // When initializing the rows
    click(r.initRows);

    // Then expect "parent 1" to be collapsed
    expect(cell(r, 2, 0).textContent).toBe("+");
  });

  it("can render with rows with initSelected defined", async () => {
    const selectCol = selectColumn<Row>();
    const nameCol: GridColumn<Row> = { header: "Name", data: ({ name }) => ({ content: name }), mw: "160px" };

    // Given rows initially set as selected
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
      { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
    ];

    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      return <GridTable<Row> api={_api} columns={[selectCol, nameCol]} rows={rows} />;
    }

    // When rendering the table
    const r = await render(<Test />);

    // Then all rows are shown as selected
    expect(cellAnd(r, 1, 0, "select")).toBeChecked();
    expect(cellAnd(r, 2, 0, "select")).toBeChecked();

    // And the api can fetch them
    expect(api.current!.getSelectedRowIds()).toEqual(["1", "2"]);

    // And when we unselect all
    click(cellAnd(r, 1, 0, "select"));
    click(cellAnd(r, 2, 0, "select"));

    // Then all rows are shown as unselected
    expect(cellAnd(r, 1, 0, "select")).not.toBeChecked();
    expect(cellAnd(r, 2, 0, "select")).not.toBeChecked();

    // And they can no longer be fetched by the api
    expect(api.current!.getSelectedRowIds()).toEqual([]);
  });

  it("can render with rows with initSelected defined include the children rows", async () => {
    type ParentRow = { kind: "parent"; id: string; data: string };
    type ChildRow = { kind: "child"; id: string; data: string };
    type GrandChildRow = { kind: "grandChild"; id: string; data: string };
    type Row = ParentRow | ChildRow | GrandChildRow;

    const selectCol = selectColumn<Row>();
    const nameCol: GridColumn<Row> = {
      parent: (name) => name,
      child: (name) => name,
      grandChild: (name) => name,
      mw: "160px",
    };

    // Given rows initially set as selected
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      {
        kind: "parent",
        id: "1",
        data: "Howard Stark",
        inferSelectedState: false,
        initSelected: true,
        children: [
          {
            kind: "child" as const,
            id: "2",
            data: "Tony Stark",
            initSelected: false,
            inferSelectedState: false,
            children: [
              {
                kind: "grandChild" as const,
                id: "5",
                data: "Morgan Stark",
                initSelected: true,
              },
            ],
          },
        ],
      },
      {
        kind: "parent",
        id: "3",
        data: "Odin",
        inferSelectedState: false,
        initSelected: false,
        children: [
          {
            kind: "child" as const,
            id: "4",
            data: "Thor",
            initSelected: true,
          },
        ],
      },
    ] as GridDataRow<Row>[];

    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };

    function Test() {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      return <GridTable<Row> api={_api} columns={[selectCol, nameCol]} rows={rows} />;
    }

    // When rendering the table
    const r = await render(<Test />);

    expect(tableSnapshot(r)).toMatchInlineSnapshot(`
      "
      | on              |
      | --------------- |
      | on Howard Stark |
      | on Tony Stark   |
      | on Morgan Stark |
      | on Odin         |
      | on Thor         |
      "
    `);

    // Then all rows are shown as selected
    expect(cell(r, 1, 0)).toHaveTextContent("Howard Stark");
    expect(cellAnd(r, 1, 0, "select")).toBeChecked();

    expect(cell(r, 2, 0)).toHaveTextContent("Tony Stark");
    expect(cellAnd(r, 2, 0, "select")).not.toBeChecked();

    expect(cell(r, 3, 0)).toHaveTextContent("Morgan Stark");
    expect(cellAnd(r, 3, 0, "select")).toBeChecked();

    expect(cell(r, 4, 0)).toHaveTextContent("Odin");
    expect(cellAnd(r, 4, 0, "select")).not.toBeChecked();

    expect(cell(r, 5, 0)).toHaveTextContent("Thor");
    expect(cellAnd(r, 5, 0, "select")).toBeChecked();

    // And they can no longer be fetched by the api
    expect(api.current!.getSelectedRowIds()).toEqual(["1", "5", "4"]);
  });

  describe("expandable columns", () => {
    type ExpandHeader = { id: "expandableHeader"; kind: "expandableHeader" };
    type Header = { id: "header"; kind: "header" };
    type ExpandableData = {
      kind: "data";
      data: { firstName: string | undefined; lastName: string | undefined; age: number | undefined };
    };
    type ExpandableRow = ExpandHeader | Header | ExpandableData;

    it("can expand and collapse columns", async () => {
      // Given a table with expandable columns
      // When initially rendered
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              expandableHeader: () => "Client name",
              header: (data, { expanded }) => (expanded ? "First name" : "Full name"),
              data: ({ firstName, lastName }, { expanded }) => (expanded ? firstName : `${firstName} ${lastName}`),
              expandColumns: [
                column<ExpandableRow>({
                  expandableHeader: emptyCell,
                  header: "Last name",
                  data: ({ lastName }) => lastName,
                }),
              ],
            }),
            column<ExpandableRow>({ expandableHeader: () => "Age", header: emptyCell, data: ({ age }) => age }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
        />,
      );

      // Then only two columns are shown
      expect(cell(r, 0, 0)).toHaveTextContent("Client name");
      expect(cell(r, 0, 1)).toHaveTextContent("Age");
      // And the header row displays the expected values when the column is collapsed
      expect(cell(r, 1, 0)).toHaveTextContent("Full name");
      expect(cell(r, 1, 1)).toBeEmptyDOMElement();
      // And the data row displays the expected values when the column is collapsed
      expect(cell(r, 2, 0)).toHaveTextContent("Brandon Dow");
      expect(cell(r, 2, 1)).toHaveTextContent("36");

      // When clicking to expand the column
      click(r.expandableColumn);

      // Then the new column in introduced and the existing column's values have been updated
      expect(cell(r, 1, 0)).toHaveTextContent("First name");
      expect(cell(r, 1, 1)).toHaveTextContent("Last name");
      // And the data row displays the expected values when the column is collapsed
      expect(cell(r, 2, 0)).toHaveTextContent("Brandon");
      expect(cell(r, 2, 1)).toHaveTextContent("Dow");
    });

    it("shows expanded children not in the stored visible columns", async () => {
      // Given visible columns stored from a prior visit while the column was collapsed
      sessionStorage.setItem("nameAge", JSON.stringify(["name", "age"]));
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              id: "name",
              expandableHeader: () => "Client name",
              header: emptyCell,
              data: ({ firstName }) => firstName,
              expandColumns: [
                column<ExpandableRow>({
                  id: "lastName",
                  expandableHeader: emptyCell,
                  header: "Last name",
                  data: ({ lastName }) => lastName,
                }),
              ],
            }),
            column<ExpandableRow>({
              id: "age",
              expandableHeader: () => "Age",
              header: emptyCell,
              data: ({ age }) => age,
            }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
        />,
      );

      // When expanding the column
      click(r.expandableColumn);

      // Then the child column is shown before the next column
      expect(cell(r, 2, 1)).toHaveTextContent("Dow");
      expect(cell(r, 2, 2)).toHaveTextContent("36");
    });

    it("can initialize with a column expanded", async () => {
      // Given a table with expandable columns
      // When initially rendered with the expandable column set to `initExpanded: true`.
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              expandableHeader: () => "Client name",
              header: (data, { expanded }) => (expanded ? "First name" : "Full name"),
              data: ({ firstName }) => firstName,
              expandColumns: [
                column<ExpandableRow>({
                  expandableHeader: emptyCell,
                  header: "Last name",
                  data: ({ lastName }) => lastName,
                }),
              ],
              initExpanded: true,
            }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
        />,
      );

      // Then the column is initially expanded
      expect(cell(r, 1, 0)).toHaveTextContent("First name");
      expect(cell(r, 1, 1)).toHaveTextContent("Last name");
    });

    it("can expand columns when `expandedWidth` defines a value", async () => {
      // Given a table with `expandedWidth` defined
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              expandableHeader: () => "Client name",
              header: () => "Name",
              data: ({ firstName }) => firstName,
              expandedWidth: "300px",
              initExpanded: true,
              w: "200px",
            }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
        />,
      );

      // Then the table still renders correctly with the expanded column enabled
      expect(cell(r, 1, 0)).toHaveTextContent("Name");
      expect(cell(r, 2, 0)).toHaveTextContent("Brandon");
    });

    it("auto assigns 'visibleColumnsStorageKey'", async () => {
      vi.spyOn(Object.getPrototypeOf(window.sessionStorage), "setItem");

      // Given some hide-able columns
      const columns: GridColumn<Row>[] = [
        { id: "name", header: () => "Name", data: ({ name }) => name, canHide: true, initHidden: false },
        { id: "value", header: () => "Value", data: ({ value }) => value, canHide: true },
        { id: "action", header: () => "Action", data: () => "action" },
      ];

      // Given a table
      await render(<GridTable columns={columns} rows={rows} />);
      // Then the visible column session storage is defined using a key build via the columns' `id` prop
      expect(sessionStorage.setItem).toHaveBeenLastCalledWith("nameValueAction", '["name","action"]');
    });

    it("keeps a conditional action column visible after remount when toggling read/edit", async () => {
      // Given a table whose action column is conditionally added based on an `editing` flag,
      // which also changes the auto-derived `visibleColumnsStorageKey` (e.g. "nameValue" vs "nameValueAction").
      function Test({ startEditing }: { startEditing: boolean }) {
        const [editing, setEditing] = useState(startEditing);
        const columns = useMemo<GridColumn<Row>[]>(
          () => [
            column<Row>({ id: "name", header: () => "Name", data: ({ name }) => name }),
            column<Row>({ id: "value", header: () => "Value", data: ({ value }) => value }),
            ...(editing ? [actionColumn<Row>({ id: "action", header: emptyCell, data: () => "trash" })] : []),
          ],
          [editing],
        );
        return (
          <div>
            <button data-testid="toggle" onClick={() => setEditing((e) => !e)} />
            <GridTable columns={columns} rows={rows} />
          </div>
        );
      }

      // When we enter edit mode (action column appears) and go back to read mode, then unmount
      const r1 = await render(<Test startEditing={false} />);
      click(r1.toggle);
      click(r1.toggle);
      r1.unmount();

      // And we remount the table fresh (new TableState/ColumnStates) and re-enter edit mode
      const r2 = await render(<Test startEditing={false} />);
      click(r2.toggle);

      // Then the action column still renders (it used to disappear b/c a leaked autorun had
      // overwritten the "nameValueAction" storage key with the read-mode visible set).
      expect(cell(r2, 1, 2)).toHaveTextContent("trash");
    });

    it("shows a column that can't be hidden when the stored visible columns leave it out", async () => {
      // Given visible columns stored by an earlier layout with the same column ids, which left out the action column
      sessionStorage.setItem("nameValueAction", JSON.stringify(["name"]));
      // And hideable name and value columns, and an action column that can't be hidden
      const api = new GridTableApiImpl<Row>();
      const columns = [
        column<Row>({ id: "name", header: () => "Name", data: ({ name }) => name }),
        column<Row>({ id: "value", header: () => "Value", data: ({ value }) => value }),
        actionColumn<Row>({ id: "action", header: emptyCell, data: () => "trash" }),
      ];
      // When the table renders
      await render(<GridTable api={api} columns={columns} rows={rows} />);
      // Then the hideable columns follow the stored list, but the action column is still shown
      expect(api.getVisibleColumnIds()).toEqual(["name", "action"]);
    });

    it("keeps a column that can't be hidden visible when the visible columns leave it out", async () => {
      // Given hideable name and value columns, and an action column that can't be hidden
      const api = new GridTableApiImpl<Row>();
      const columns = [
        column<Row>({ id: "name", header: () => "Name", data: ({ name }) => name }),
        column<Row>({ id: "value", header: () => "Value", data: ({ value }) => value }),
        actionColumn<Row>({ id: "action", header: emptyCell, data: () => "trash" }),
      ];
      await render(<GridTable api={api} columns={columns} rows={rows} />);
      // When the visible columns leave out the value and action columns
      act(() => api.setVisibleColumns(["name"]));
      // Then the value column is hidden, but the action column is still visible
      expect(api.getVisibleColumnIds()).toEqual(["name", "action"]);
    });

    it("keeps the visibility of a column that's absent when the visible columns are set", async () => {
      // Given hideable id and name columns, and a hideable value column that's only added while editing
      const api = new GridTableApiImpl<Row>();
      function Test() {
        const [editing, setEditing] = useState(true);
        const columns = useMemo(
          () => [
            column<Row>({ id: "id", header: () => "Id", data: (data, { row }) => row.id }),
            column<Row>({ id: "name", header: () => "Name", data: ({ name }) => name }),
            ...(editing ? [column<Row>({ id: "value", header: () => "Value", data: ({ value }) => value })] : []),
          ],
          [editing],
        );
        return (
          <div>
            <button data-testid="toggle" onClick={() => setEditing((e) => !e)} />
            <GridTable api={api} columns={columns} rows={rows} />
          </div>
        );
      }
      const r = await render(<Test />);
      expect(api.getVisibleColumnIds()).toEqual(["id", "name", "value"]);
      // When editing stops, and the id column is hidden while the value column is absent
      click(r.toggle);
      act(() => api.setVisibleColumns(["name"]));
      // And editing starts again
      click(r.toggle);
      // Then the id column stays hidden, and the value column comes back visible
      expect(api.getVisibleColumnIds()).toEqual(["name", "value"]);
    });

    it("hides an absent column that shares a name when shareColumnVisibility is set", async () => {
      // Given a hideable id column, two groups whose Cost leaves share a name, and a Notes column only in group B
      const api = new GridTableApiImpl<Row>();
      const idColumn = column<Row>({ id: "id", header: () => "Id", data: (data, { row }) => row.id });
      const aColumns = groupColumns<Row>({
        id: "a",
        header: "A",
        columns: [{ id: "aCost", name: "Cost", header: "Cost", data: ({ name }) => name }],
      });
      const bColumns = groupColumns<Row>({
        id: "b",
        header: "B",
        columns: [
          { id: "bCost", name: "Cost", header: "Cost", data: ({ value }) => value },
          { id: "bNotes", name: "Notes", header: "Notes", data: ({ name }) => name },
        ],
      });
      const allColumns = [idColumn, ...aColumns, ...bColumns];
      const r = await render(<GridTable api={api} columns={allColumns} rows={rows} />);
      expect(api.getVisibleColumnIds()).toEqual(["id", "aCost", "bCost", "bNotes"]);
      // When group B is removed, and Cost is hidden with shared visibility
      r.rerender(<GridTable api={api} columns={[idColumn, ...aColumns]} rows={rows} />);
      act(() => api.setVisibleColumns(["id"], { shareColumnVisibility: true }));
      // And group B comes back
      r.rerender(<GridTable api={api} columns={allColumns} rows={rows} />);
      // Then group B's Cost column is hidden too, and its Notes column, which has no same-name column, is unchanged
      expect(api.getVisibleColumnIds()).toEqual(["id", "bNotes"]);
    });

    it("shows a hidden column when it changes to a column that can't be hidden", async () => {
      // Given hideable name and value columns, where the value column can't be hidden while editing
      const api = new GridTableApiImpl<Row>();
      function Test() {
        const [editing, setEditing] = useState(false);
        const columns = useMemo(
          () => [
            column<Row>({ id: "name", header: () => "Name", data: ({ name }) => name }),
            column<Row>({ id: "value", header: () => "Value", data: ({ value }) => value, canHide: !editing }),
          ],
          [editing],
        );
        return (
          <div>
            <button data-testid="toggle" onClick={() => setEditing((e) => !e)} />
            <GridTable api={api} columns={columns} rows={rows} />
          </div>
        );
      }
      const r = await render(<Test />);
      // And the value column is hidden
      act(() => api.setVisibleColumns(["name"]));
      expect(api.getVisibleColumnIds()).toEqual(["name"]);
      // When editing starts, so the value column can't be hidden
      click(r.toggle);
      // Then the value column is shown
      expect(api.getVisibleColumnIds()).toEqual(["name", "value"]);
    });

    it("accepts a specified 'visibleColumnsStorageKey'", async () => {
      vi.spyOn(Object.getPrototypeOf(window.sessionStorage), "setItem");

      // Given some hide-able columns
      const columns: GridColumn<Row>[] = [
        { id: "name", header: () => "Name", data: ({ name }) => name, canHide: true, initHidden: false },
        { id: "value", header: () => "Value", data: ({ value }) => value, canHide: true },
      ];

      // And a table with setting the `visibleColumnsStorageKey`
      await render(<GridTable columns={columns} rows={rows} visibleColumnsStorageKey="testStorageKey" />);
      // Then the visible column session storage is defined using the `visibleColumnsStorageKey` prop
      expect(sessionStorage.setItem).toHaveBeenCalledWith("testStorageKey", '["name"]');
      // And the column widths are also persisted using the same storage key
      expect(sessionStorage.setItem).toHaveBeenCalledWith("columnWidths_testStorageKey", "{}");
    });

    it("adds resize handles on content columns only", async () => {
      // Given action and content columns (matches GridTableLayout-style tables)
      const columns: GridColumn<Row>[] = [
        collapseColumn<Row>(),
        selectColumn<Row>(),
        column<Row>({ id: "name-col", header: "Name", data: ({ name }) => name }),
        column<Row>({ id: "value-col", header: "Value", data: ({ value }) => value }),
      ];

      // When the table renders with resizing enabled
      const r = await render(<GridTable columns={columns} rows={rows} />);

      // Then handles appear on content columns, not action columns (value is last, so no handle)
      const handleColumnIds = r
        .queryAllByTestId("columnResizeHandle_handle")
        .map((el) => el.getAttribute("data-column-id"));
      expect(handleColumnIds).toEqual(["name-col"]);
    });

    it("does not add resize handles on layout gutter columns", async () => {
      // Given document-scroll gutters
      const columns: GridColumn<Row>[] = [
        column<Row>({ id: "name-col", header: "Name", data: ({ name }) => name }),
        column<Row>({ id: "value-col", header: "Value", data: ({ value }) => value }),
      ];

      const r = await render(
        <DocumentScrollLayoutProvider>
          <GridTable columns={columns} rows={rows} columnGutter />
        </DocumentScrollLayoutProvider>,
      );

      // Then gutters are excluded; content columns before the last still get handles
      const handleColumnIds = r
        .queryAllByTestId("columnResizeHandle_handle")
        .map((el) => el.getAttribute("data-column-id"));
      expect(handleColumnIds).toEqual(["name-col", "value-col"]);
      expect(handleColumnIds).not.toContain(layoutGutterLeftColumnId);
      expect(handleColumnIds).not.toContain(layoutGutterRightColumnId);
    });

    it("respects setting inferSelectState to false", async () => {
      // Given nested rows
      const rows: GridDataRow<NestedRow>[] = [
        simpleHeader,
        {
          // With one parent that sets `inferSelectedState: false`
          ...{ kind: "parent", id: "p1", inferSelectedState: false, data: { name: "parent 1" } },
          children: [
            {
              ...{ kind: "child", id: "p1c1", data: { name: "child 1" } },
              children: [
                { kind: "grandChild", id: "p1c1gc1", data: { name: "grandChild p1c1gc1" } },
                { kind: "grandChild", id: "p1c1gc2", data: { name: "grandChild p1c1gc2" } },
              ],
            },
          ],
        },
      ];
      const api: MutableRefObject<GridTableApi<NestedRow> | undefined> = { current: undefined };
      const r = await render(<TestFilterAndSelect api={api} rows={rows} />);

      // When selecting a grand child of the grandparent that sets `inferSelectedState: false`
      click(cellAnd(r, 3, 1, "select"));

      // Then the header row should be indeterminate
      expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      // And the parent row to not be checked.
      expect(cellAnd(r, 1, 1, "select")).not.toBeChecked();
      // And the child row should show indeterminate
      expect(cellAnd(r, 2, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      expect(api.current!.getSelectedRowIds()).toEqual(["p1c1gc1"]);

      // When selecting the parent
      click(cellAnd(r, 1, 1, "select"));

      // Then children should not be selected
      expect(cellAnd(r, 0, 1, "select")).not.toBeChecked();
      expect(cellAnd(r, 1, 1, "select")).toBeChecked();
      expect(cellAnd(r, 2, 1, "select")).not.toBeChecked();
      expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1gc1"]);

      // select children
      click(cellAnd(r, 0, 1, "select"));
      click(cellAnd(r, 2, 1, "select"));

      // When unselecting a single grand child
      click(cellAnd(r, 3, 1, "select"));

      // Then the header row should return to indeterminate
      expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      // And the parent row to remain checked, b/c it does not infer selected
      expect(cellAnd(r, 1, 1, "select")).toBeChecked();
      // And the child row should return to indeterminate, b/c it does infer selected
      expect(cellAnd(r, 2, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      expect(api.current!.getSelectedRowIds()).toEqual(["p1", "p1c1gc2"]);
    });

    it("respects initExpand and updates localStorage", async () => {
      const tableIdentifier = "persistCollapse";

      // Given a table with expandable columns that are initially expanded
      // When initially rendered with the expandable column set to `initExpanded: true`.
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              expandableHeader: () => "Client name",
              initExpanded: true,
              header: () => "First name",
              data: ({ firstName }) => firstName,
              expandColumns: [
                column<ExpandableRow>({
                  expandableHeader: emptyCell,
                  header: "Last name",
                  data: ({ lastName }) => lastName,
                }),
              ],
            }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
          persistCollapse={tableIdentifier}
        />,
      );

      // Then the column is initially expanded
      expect(cell(r, 1, 0)).toHaveTextContent("First name");
      expect(cell(r, 1, 1)).toHaveTextContent("Last name");
      // And the local storage value is updated with the current state
      expect(sessionStorage.getItem(`expandedColumn_${tableIdentifier}`)).toBe('["beamColumn_0"]');
    });

    it("respects initially expands columns set in localstorage", async () => {
      const tableIdentifier = "persistCollapse";

      sessionStorage.setItem(`expandedColumn_${tableIdentifier}`, JSON.stringify(["column1"]));

      // Given a table with expandable columns that are initially expanded
      // When initially rendered with the expandable column not initially collapsed
      const r = await render(
        <GridTable
          columns={[
            column<ExpandableRow>({
              id: "column1",
              expandableHeader: () => "Client name",
              header: () => "First name",
              data: ({ firstName }) => firstName,
              expandColumns: [
                column<ExpandableRow>({
                  expandableHeader: emptyCell,
                  header: "Last name",
                  data: ({ lastName }) => lastName,
                }),
              ],
            }),
          ]}
          rows={[
            { kind: "header", id: "header", data: {} },
            { kind: "expandableHeader", id: "expandableHeader", data: {} },
            { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
          ]}
          persistCollapse={tableIdentifier}
        />,
      );

      // Then the column is initially expanded
      expect(cell(r, 1, 0)).toHaveTextContent("First name");
      expect(cell(r, 1, 1)).toHaveTextContent("Last name");
    });

    it("ignores init expanded, but respects new columns", async () => {
      // Given a table with a column that is initially hidden, and initially expanded where the expanded columns are lazily loaded
      const columns: GridColumn<ExpandableRow>[] = [
        {
          id: "myColumn",
          header: emptyCell,
          data: ({ firstName }) => firstName,
          expandableHeader: "First Name",
        },
        {
          id: "myColumn2",
          initHidden: true,
          initExpanded: true,
          canHide: true,
          header: "First",
          data: ({ firstName }) => firstName,
          expandableHeader: "name",
          expandColumns: async () => [
            column<ExpandableRow>({
              expandableHeader: emptyCell,
              header: "Last Name",
              data: ({ lastName }) => lastName,
              w: "250px",
            }),
            column<ExpandableRow>({
              expandableHeader: emptyCell,
              header: "Age",
              data: ({ age }) => age,
              w: "80px",
            }),
          ],
        },
      ];

      const rows: GridDataRow<ExpandableRow>[] = [
        { kind: "header", id: "header", data: {} },
        { kind: "expandableHeader", id: "expandableHeader", data: {} },
        { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
      ];

      // And a table tied to the GridTableApi
      const api: MutableRefObject<GridTableApi<ExpandableRow> | undefined> = { current: undefined };

      function Test() {
        const _api = useGridTableApi<ExpandableRow>();
        api.current = _api;
        return <GridTable api={_api} columns={columns} rows={rows} />;
      }

      // When rendering the table
      const r = await render(<Test />);
      // Then the column is initially hidden
      expect(row(r, 1).childNodes).toHaveLength(1);
      // When setting the column to be visible
      // TODO: validate this eslint-disable with https://app.shortcut.com/homebound-team/story/40045
      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        api.current?.setVisibleColumns(api.current.getVisibleColumnIds().concat("myColumn2"));
        // wait for promise to resolve
        await wait();
      });
      // then expect 2 columns + 2 expandable columns to be visible
      expect(row(r, 1).childNodes).toHaveLength(4);
    });

    it("ignores initExpanded for existing columns on rerender", async () => {
      // Given a table with a column that is initially expanded
      // And a table tied to the GridTableApi
      const api: MutableRefObject<GridTableApi<ExpandableRow> | undefined> = { current: undefined };

      function Test() {
        const _api = useGridTableApi<ExpandableRow>();
        api.current = _api;
        return (
          <GridTable
            api={_api}
            columns={[
              column<ExpandableRow>({
                id: "columnA",
                expandableHeader: () => "Client name",
                initExpanded: true,
                header: (data, { expanded }) => (expanded ? "First name" : "Full name"),
                data: ({ firstName, lastName }, { expanded }) => (expanded ? firstName : `${firstName} ${lastName}`),
                expandColumns: [
                  column<ExpandableRow>({
                    expandableHeader: emptyCell,
                    header: "Last name",
                    data: ({ lastName }) => lastName,
                  }),
                ],
              }),
              column<ExpandableRow>({
                id: "columnB",
                initHidden: true,
                canHide: true,
                expandableHeader: () => "Age",
                header: emptyCell,
                data: ({ age }) => age,
              }),
            ]}
            rows={[
              { kind: "header", id: "header", data: {} },
              { kind: "expandableHeader", id: "expandableHeader", data: {} },
              { kind: "data", id: "user:1", data: { firstName: "Brandon", lastName: "Dow", age: 36 } },
            ]}
          />
        );
      }

      // When rendering the table
      const r = await render(<Test />);

      // Then the column is initially expanded (1 column + 1 expanded column)
      expect(row(r, 1).childNodes).toHaveLength(2);
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Client name |
        | First name  | Last name |
        | ----------- | --------- |
        | Brandon     | Dow       |
        "
      `);

      //  When clicking to collapse `columnA`
      click(r.expandableColumn);

      // Then the column is collapsed
      expect(row(r, 1).childNodes).toHaveLength(1);
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Client name |
        | Full name   |
        | ----------- |
        | Brandon Dow |
        "
      `);

      // And when then triggering new `columnB` to be introduced
      // TODO: validate this eslint-disable with https://app.shortcut.com/homebound-team/story/40045
      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        api.current?.setVisibleColumns(api.current.getVisibleColumnIds().concat("columnB"));
        await wait();
      });

      // Then the `columnA` remains collapsed
      expect(row(r, 1).childNodes).toHaveLength(2);
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Client name | Age |
        | Full name   |     |
        | ----------- | --- |
        | Brandon Dow | 36  |
        "
      `);
    });
  });

  describe("group columns", () => {
    type GroupHeader = { id: "groupHeader"; kind: "groupHeader" };
    type Header = { id: "header"; kind: "header" };
    type GroupData = {
      kind: "data";
      data: { name: string; range: string; average: string; cost: string };
    };
    type GroupRow = GroupHeader | Header | GroupData;

    it("spans each group across its visible leaves", async () => {
      // Given a select column, an ungrouped column, a two-column group, and a one-column group
      const r = await render(<GridTable columns={createGroupColumns()} rows={createGroupRows()} />);

      // Then the group row spans offerings across Range and Average, and sycamore across Cost.
      // The select checkbox renders in the Name cell, so it is not its own cell.
      expect(cell(r, 0, 0)).toHaveTextContent("");
      expect(cell(r, 0, 1)).toHaveTextContent("All Product Offerings");
      expect(cell(r, 0, 2)).toHaveTextContent("The Sycamore");
      expect(row(r, 0).childNodes).toHaveLength(3);
      // And the column headers stay on the second row, with the select toggle in Name
      expect(cell(r, 1, 0).querySelector("input")).not.toBeNull();
      expect(cell(r, 1, 0)).toHaveTextContent("Name");
      expect(cell(r, 1, 1)).toHaveTextContent("Range");
      expect(cell(r, 1, 2)).toHaveTextContent("Average");
      expect(cell(r, 1, 3)).toHaveTextContent("Cost");
      expect(cell(r, 2, 1)).toHaveTextContent("$1–$2");
      expect(cell(r, 2, 3)).toHaveTextContent("$3");
    });

    it("shrinks a group when one leaf is hidden", async () => {
      // Given the grouped table
      const api: MutableRefObject<GridTableApi<GroupRow> | undefined> = { current: undefined };
      function GroupTable() {
        const _api = useGridTableApi<GroupRow>();
        api.current = _api;
        return <GridTable api={_api} columns={createGroupColumns()} rows={createGroupRows()} />;
      }
      const r = await render(<GroupTable />);

      // When Average is hidden
      await act(async () => {
        api.current?.setVisibleColumns(["beamSelectColumn", "name", "range", "cost"]);
      });

      // Then offerings remains over Range only
      expect(cell(r, 0, 1)).toHaveTextContent("All Product Offerings");
      expect(cell(r, 1, 1)).toHaveTextContent("Range");
      expect(cell(r, 1, 2)).toHaveTextContent("Cost");
      expect(row(r, 1).childNodes).toHaveLength(3);
    });

    it("keeps the group label when the first leaf is hidden", async () => {
      // Given the grouped table
      const api: MutableRefObject<GridTableApi<GroupRow> | undefined> = { current: undefined };
      function GroupTable() {
        const _api = useGridTableApi<GroupRow>();
        api.current = _api;
        return <GridTable api={_api} columns={createGroupColumns()} rows={createGroupRows()} />;
      }
      const r = await render(<GroupTable />);

      // When Range is hidden
      await act(async () => {
        api.current?.setVisibleColumns(["beamSelectColumn", "name", "average", "cost"]);
      });

      // Then offerings is shown over Average
      expect(cell(r, 0, 1)).toHaveTextContent("All Product Offerings");
      expect(cell(r, 1, 1)).toHaveTextContent("Average");
      expect(cell(r, 1, 2)).toHaveTextContent("Cost");
    });

    it("reflows the stripe when a whole group is hidden", async () => {
      // Given three groups, with the first and third striped
      const api: MutableRefObject<GridTableApi<GroupRow> | undefined> = { current: undefined };
      const groupStripe = { backgroundColor: Palette.Gray100 };
      function GroupTable() {
        const _api = useGridTableApi<GroupRow>();
        api.current = _api;
        return (
          <GridTable
            api={_api}
            columns={createStripeColumns()}
            rows={createGroupRows()}
            style={{ columnStriping: Palette.Gray100 }}
          />
        );
      }
      const r = await render(<GroupTable />);

      // When the striped first group is hidden
      await act(async () => {
        api.current?.setVisibleColumns(["beamSelectColumn", "name", "notes", "cost", "price"]);
      });

      // Then Sycamore is the first remaining group and still follows Name, so it keeps the stripe
      expect(cell(r, 0, 2)).toHaveTextContent("The Sycamore");
      expect(cell(r, 0, 2)).toHaveStyle(groupStripe);
      expect(cell(r, 1, 2)).toHaveStyle(groupStripe);
      expect(cell(r, 2, 2)).toHaveStyle(groupStripe);
      expect(cell(r, 0, 3)).toHaveTextContent("The Magnolia");
      expect(cell(r, 0, 3)).not.toHaveStyle(groupStripe);
      expect(cell(r, 1, 3)).not.toHaveStyle(groupStripe);
      expect(cell(r, 2, 3)).not.toHaveStyle(groupStripe);
    });

    it("stripes leftover columns once every group is hidden", async () => {
      // Given a grouped table using column striping
      const api: MutableRefObject<GridTableApi<GroupRow> | undefined> = { current: undefined };
      function GroupTable() {
        const _api = useGridTableApi<GroupRow>();
        api.current = _api;
        return (
          <GridTable
            api={_api}
            columns={createStripeColumns()}
            rows={createGroupRows()}
            style={{ columnStriping: Palette.Gray100 }}
          />
        );
      }
      const groupStripe = { backgroundColor: Palette.Gray100 };
      const r = await render(<GroupTable />);

      // When every group is hidden, leaving select, name, and notes
      await act(async () => {
        api.current?.setVisibleColumns(["beamSelectColumn", "name", "notes"]);
      });

      // Then the checkbox lives in Name, which stays unstriped, and notes takes the stripe
      expect(cell(r, 2, 0)).not.toHaveStyle(groupStripe);
      expect(cell(r, 2, 1)).toHaveStyle(groupStripe);
    });

    function createGroupColumns(): GridColumn<GroupRow>[] {
      return [
        selectColumn<GroupRow>(),
        column<GroupRow>({
          id: "name",
          groupHeader: emptyCell,
          header: "Name",
          data: ({ name }) => name,
        }),
        ...groupColumns<GroupRow>({
          id: "offerings",
          header: "All Product Offerings",
          columns: [
            { id: "range", header: "Range", data: ({ range }) => range },
            { id: "average", header: "Average", data: ({ average }) => average },
          ],
        }),
        ...groupColumns<GroupRow>({
          id: "sycamore",
          header: "The Sycamore",
          columns: [{ id: "cost", header: "Cost", data: ({ cost }) => cost }],
        }),
      ];
    }

    function createStripeColumns(): GridColumn<GroupRow>[] {
      const [select, name, range, average, cost] = createGroupColumns();
      return [
        select,
        name,
        range,
        average,
        column<GroupRow>({
          id: "notes",
          groupHeader: emptyCell,
          header: "Notes",
          data: () => "note",
        }),
        cost,
        ...groupColumns<GroupRow>({
          id: "magnolia",
          header: "The Magnolia",
          columns: [{ id: "price", header: "Price", data: () => "$4" }],
        }),
      ];
    }

    function createGroupRows(): GridDataRow<GroupRow>[] {
      return [
        { kind: "groupHeader", id: "groupHeader", data: {} },
        { kind: "header", id: "header", data: {} },
        {
          kind: "data",
          id: "plan-1",
          data: { name: "Plan", range: "$1–$2", average: "$1.50", cost: "$3" },
        },
      ];
    }
  });

  it("reflows column stripes when a column is hidden", async () => {
    // Given three content columns, with the first left plain
    const columnStripe = { backgroundColor: Palette.Gray100 };
    const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };

    function StripeTable() {
      const _api = useGridTableApi<Row>();
      api.current = _api;
      return (
        <GridTable
          api={_api}
          columns={[
            { id: "name", header: () => "Name", data: ({ name }) => name, canHide: true, initHidden: false },
            { id: "value", header: () => "Value", data: ({ value }) => value },
            { id: "extra", header: () => "Extra", data: () => "extra" },
          ]}
          rows={rows}
          style={{ columnStriping: Palette.Gray100 }}
        />
      );
    }
    const r = await render(<StripeTable />);

    // When the first column is hidden
    await act(async () => {
      api.current?.setVisibleColumns(["value", "extra"]);
    });

    // Then value is the first content column, so extra takes the stripe
    expect(cell(r, 1, 0)).toHaveTextContent("1");
    expect(cell(r, 1, 0)).not.toHaveStyle(columnStripe);
    expect(cell(r, 1, 1)).toHaveStyle(columnStripe);
  });

  it("can be tested with a human readable inlineSnapshot using tableSnapshot()", async () => {
    // Given a table with simple data
    const r = await render(
      <GridTable
        columns={[nameColumn, valueColumn]}
        sorting={{ on: "client" }}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "Row 1", value: 200 } },
          { kind: "data", id: "2", data: { name: "Row 2 with a longer name", value: 300 } },
          { kind: "data", id: "3", data: { name: "Row 3", value: 1000 } },
        ]}
      />,
    );

    // Then a text snapshot should be generated when using `tableSnapshot`
    expect(tableSnapshot(r)).toMatchInlineSnapshot(`
      "
      | Name                     | Value |
      | ------------------------ | ----- |
      | Row 1                    | 200   |
      | Row 2 with a longer name | 300   |
      | Row 3                    | 1000  |
      "
    `);
  });

  it("tableSnapshot can use a subset of columns", async () => {
    // Given a table with simple data
    const r = await render(
      <GridTable
        columns={[idColumn, nameColumn, valueColumn]}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "Row 1", value: 200 } },
          { kind: "data", id: "2", data: { name: "Row 2", value: 300 } },
          { kind: "data", id: "3", data: { name: "Row 3", value: 1000 } },
        ]}
      />,
    );

    // Then a text snapshot should be generated when using `tableSnapshot`
    expect(tableSnapshot(r, ["Id", "Value"])).toMatchInlineSnapshot(`
      "
      | Id | Value |
      | -- | ----- |
      | 1  | 200   |
      | 2  | 300   |
      | 3  | 1000  |
      "
    `);
  });

  it("tableSnapshot can target a table by a custom testId", async () => {
    // Given two tables rendered together with distinct testIds
    const r = await render(
      <div>
        <GridTable
          id="firstTable"
          columns={[nameColumn, valueColumn]}
          rows={[simpleHeader, { kind: "data", id: "1", data: { name: "First Row", value: 100 } }]}
        />
        <GridTable
          id="secondTable"
          columns={[nameColumn, valueColumn]}
          rows={[simpleHeader, { kind: "data", id: "1", data: { name: "Second Row", value: 200 } }]}
        />
      </div>,
    );

    // Then the snapshot can be scoped to the second table via the tableTestId argument
    expect(tableSnapshot(r, [], "secondTable")).toMatchInlineSnapshot(`
      "
      | Name       | Value |
      | ---------- | ----- |
      | Second Row | 200   |
      "
    `);
  });

  it("renders totals row in the correct order", async () => {
    type Row = SimpleHeaderAndData<Data> | TotalsRow;
    // Given a table with simple header, totals, and data row
    const valueColumn: GridColumn<Row> = {
      totals: () => ({ content: "totals" }),
      header: () => ({ content: "header value" }),
      data: () => ({ content: "data value" }),
    };
    // When the table renders
    const r = await render(
      <GridTable
        columns={[valueColumn]}
        rows={[
          {
            kind: "totals",
            id: "totals",
            data: undefined,
          },
          ...rows,
        ]}
      />,
    );
    // Then the first row is header
    expect(row(r, 0)).toHaveTextContent("header value");
    // And 2nd row is the totals
    expect(row(r, 1)).toHaveTextContent("totals");
    // And final row is the data
    expect(row(r, 2)).toHaveTextContent("data value");
  });

  describe("allRowIds", () => {
    it("selects the unloaded rows with a header select-all", async () => {
      // Given two loaded rows, out of five selectable rows
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4", "5"]} />,
      );
      // When selecting all via the header
      click(r.select_0);
      // Then the count and ids include the rows that aren't loaded
      expect(api.getSelectedLeafRowCount()).toBe(5);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4", "5"]);
    });

    it("leaves out a loaded row that is deselected after a select-all", async () => {
      // Given a select-all over five rows, with two loaded
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4", "5"]} />,
      );
      click(r.select_0);
      // When deselecting a loaded row
      click(r.select_1);
      // Then it is left out of the count and ids, and the unloaded rows still count
      expect(api.getSelectedLeafRowCount()).toBe(4);
      expect(api.getSelectedRowIds()).toEqual(["2", "3", "4", "5"]);
    });

    it("selects rows that load after a select-all, but not a deselected row", async () => {
      // Given a select-all over five rows, where the loaded row 1 is deselected
      const allRowIds = ["1", "2", "3", "4", "5"];
      const api = new GridTableApiImpl<Row>();
      const r = await render(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={allRowIds} />);
      click(r.select_0);
      click(r.select_1);
      // When the next page loads rows 3 and 4
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2", "3", "4"])} allRowIds={allRowIds} />);
      // Then the new rows start selected, and row 1 stays deselected
      expect(r.select_3).toBeChecked();
      expect(r.select_1).not.toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(4);
      expect(api.getSelectedRowIds()).toEqual(["2", "3", "4", "5"]);
    });

    it("keeps a deselected row out after it unloads and loads again", async () => {
      // Given a select-all over three loaded rows, where row 3 is deselected
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2", "3"])} allRowIds={["1", "2", "3"]} />,
      );
      click(r.select_0);
      click(r.select_3);
      // When row 3 leaves the rows and then loads again
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3"]} />);
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2", "3"])} allRowIds={["1", "2", "3"]} />);
      // Then row 3 is still unchecked and out of the count
      expect(r.select_3).not.toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(2);
      expect(api.getSelectedRowIds()).toEqual(["1", "2"]);
    });

    it("leaves a deleted row out of a select-all, even if it loads again", async () => {
      // Given a select-all over five rows, with two loaded
      const allRowIds = ["1", "2", "3", "4", "5"];
      const api = new GridTableApiImpl<Row>();
      const r = await render(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={allRowIds} />);
      click(r.select_0);
      // When deleting an unloaded row and later loading it
      act(() => api.deleteRows(["5"]));
      expect(api.getSelectedLeafRowCount()).toBe(4);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4"]);
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2", "5"])} allRowIds={allRowIds} />);
      // Then it stays unchecked and out of the count
      expect(r.select_3).not.toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(4);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4"]);
    });

    it("includes rows that were previously loaded and removed before select-all", async () => {
      // Given rows 3 and 4 were loaded first, then replaced by rows 1 and 2 (leaving 3 and 4 hard-removed in state)
      const allRowIds = ["1", "2", "3", "4", "5"];
      const api = new GridTableApiImpl<Row>();
      const r = await render(<TestAllRowIds api={api} rows={getAllRowIdsRows(["3", "4"])} allRowIds={["3", "4"]} />);
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={allRowIds} />);
      // When selecting all via the header
      click(r.select_0);
      // Then rows 3 and 4 are counted and returned in the selected ids
      expect(api.getSelectedLeafRowCount()).toBe(5);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4", "5"]);
      // And when rows 3 and 4 load again, they render checked
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2", "3", "4"])} allRowIds={allRowIds} />);
      expect(r.select_3).toBeChecked();
      expect(r.select_4).toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(5);
    });

    it("shows the header as partial when only loaded rows are checked, and clicking it selects the rest", async () => {
      // Given two loaded rows out of five selectable rows
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4", "5"]} />,
      );
      // When manually checking every loaded row
      click(r.select_1);
      click(r.select_2);
      // Then the header is indeterminate, not checked
      expect(r.select_0).not.toBeChecked();
      expect(r.select_0).toHaveAttribute("data-indeterminate", "true");
      // And clicking the header selects the remaining unloaded rows
      click(r.select_0);
      expect(r.select_0).toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(5);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4", "5"]);
    });

    it("shows the header as partial when a filter adds unselected rows after select-all", async () => {
      // Given a select-all on a filtered view of rows 1 and 4
      const api = new GridTableApiImpl<Row>();
      const r = await render(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1"])} allRowIds={["1", "4"]} />);
      click(r.select_0);
      expect(r.select_0).toBeChecked();
      // When clearing the filter so unchecked rows 2 and 3 appear
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4"]} />);
      // Then the header drops to partial instead of staying checked
      expect(r.select_0).toHaveAttribute("data-indeterminate", "true");
      // And clicking the header selects all four rows
      click(r.select_0);
      expect(r.select_0).toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(4);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4"]);
    });

    it("clears the unloaded selections when the header is unchecked", async () => {
      // Given a select-all over five rows
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4", "5"]} />,
      );
      click(r.select_0);
      // When unchecking the header
      click(r.select_0);
      // Then nothing is selected
      expect(api.getSelectedLeafRowCount()).toBe(0);
      expect(api.getSelectedRowIds()).toEqual([]);
    });

    it("keeps the selection when allRowIds changes, and counts the unloaded rows it hides", async () => {
      // Given a select-all over five rows, with two loaded
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4", "5"]} />,
      );
      click(r.select_0);
      // When a filter narrows allRowIds to the first two rows
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2"]} />);
      // Then the selection is still all five rows and the header stays checked
      expect(api.getSelectedLeafRowCount()).toBe(5);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4", "5"]);
      expect(r.select_0).toBeChecked();
      // And the kept group counts the three unloaded rows without a collapse chevron
      expect(cell(r, 1, 0)).toHaveTextContent(
        "3 Rows Hidden Selected rows are hidden due to filters and haven't loaded yet. All are included in bulk actions.",
      );
      expect(r.query.chevronRight).toBeNull();
      // And when the filter also hides a loaded row, the chevron appears and notes how many aren't loaded
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1"])} allRowIds={["1"]} />);
      expect(cell(r, 1, 0)).toHaveTextContent(
        "4 Rows Hidden Rows are hidden due to filters. 3 haven't loaded yet. All are included in bulk actions.",
      );
      expect(r.chevronRight).toBeInTheDocument();
    });

    it("filters unloaded ids by kind, including when the current filter returns no rows", async () => {
      // Given a select-all over four rows, with two loaded
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4"]} />,
      );
      click(r.select_0);
      // Then unloaded ids are included for the data kind and excluded for reserved kinds
      expect(api.getSelectedRowIds("data")).toEqual(["1", "2", "3", "4"]);
      expect(api.getSelectedRowIds("header")).toEqual([]);
      // When a filter empties the visible rows
      r.rerender(<TestAllRowIds api={api} rows={[simpleHeader]} allRowIds={[]} />);
      // Then getSelectedRowIds("data") still includes the unloaded ids
      expect(api.getSelectedRowIds("data")).toEqual(["1", "2", "3", "4"]);
    });

    it("does not show kept rows when clearing a filter drops loaded rows to later pages", async () => {
      // Given a filtered table with two loaded rows and one unloaded row, all selected
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "4"])} allRowIds={["1", "4", "7"]} />,
      );
      click(r.select_0);
      // When clearing the filter widens allRowIds and resets pagination to page 1 (dropping row 4)
      r.rerender(
        <TestAllRowIds
          api={api}
          rows={getAllRowIdsRows(["1", "2", "3"])}
          allRowIds={["1", "2", "3", "4", "5", "6", "7"]}
        />,
      );
      // Then row 4 is not hoisted into the kept group, since it is still in allRowIds
      expect(cell(r, 1, 0)).not.toHaveTextContent("Hidden");
      expect(r.query.chevronRight).toBeNull();
      // And all three rows stay selected while the header shows partial
      expect(api.getSelectedLeafRowCount()).toBe(3);
      expect(api.getSelectedRowIds()).toEqual(["1", "4", "7"]);
      expect(r.select_0).toHaveAttribute("data-indeterminate", "true");
      // And clearing selections also clears the paged-out row, so a later select-all covers all seven
      act(() => api.clearSelections());
      expect(api.getSelectedLeafRowCount()).toBe(0);
      expect(api.getSelectedRowIds()).toEqual([]);
      click(r.select_0);
      expect(api.getSelectedLeafRowCount()).toBe(7);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    });

    it("keeps the header indeterminate when an individually selected row is paged out", async () => {
      // Given a table where row 4 is individually selected
      const api = new GridTableApiImpl<Row>();
      const r = await render(<TestAllRowIds api={api} rows={getAllRowIdsRows(["4"])} allRowIds={["4"]} />);
      click(r.select_1);
      // When clearing the filter resets to page 1 without row 4, while row 4 stays in allRowIds
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3", "4"]} />);
      // Then no kept-group row renders, and the header still shows partial
      expect(cell(r, 1, 0)).not.toHaveTextContent("Hidden");
      expect(api.getSelectedLeafRowCount()).toBe(1);
      expect(api.getSelectedRowIds()).toEqual(["4"]);
      expect(r.select_0).toHaveAttribute("data-indeterminate", "true");
      // And clearing selections unselects row 4
      act(() => api.clearSelections());
      expect(api.getSelectedLeafRowCount()).toBe(0);
      expect(r.select_0).not.toBeChecked();
      expect(r.select_0).not.toHaveAttribute("data-indeterminate", "true");
    });

    it("includes a previously cleared kept row in a subsequent select-all while unloaded", async () => {
      // Given a select-all over three rows where row 2 becomes a kept row after filtering
      const api = new GridTableApiImpl<Row>();
      const r = await render(
        <TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3"]} />,
      );
      click(r.select_0);
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1"])} allRowIds={["1"]} />);
      // When clearing selection, then clearing the filter so row 2 is on an unloaded page, and selecting all again
      act(() => api.clearSelections());
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1"])} allRowIds={["1", "2", "3"]} />);
      click(r.select_0);
      // Then row 2 is included in the count and ids, and renders checked when it loads again
      expect(api.getSelectedLeafRowCount()).toBe(3);
      expect(api.getSelectedRowIds()).toEqual(["1", "2", "3"]);
      r.rerender(<TestAllRowIds api={api} rows={getAllRowIdsRows(["1", "2"])} allRowIds={["1", "2", "3"]} />);
      expect(r.select_2).toBeChecked();
      expect(api.getSelectedLeafRowCount()).toBe(3);
    });
  });

  describe("hidden selected rows", () => {
    it("displays hidden selected rows when filtering server side", async () => {
      // Given the table with the initial rows selected
      // Using a "Test" component in order to be able to change the table rows via a state update
      function Test() {
        const columns = [nameColumn, valueColumn];
        const initRows: GridDataRow<Row>[] = [
          simpleHeader,
          { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
        ];
        const [rows, setRows] = useState(initRows);

        return (
          <>
            <button
              onClick={() => setRows(() => [simpleHeader, { kind: "data", id: "2", data: { name: "bar", value: 2 } }])}
              data-testid="replace"
            />
            <GridTable columns={columns} rows={rows} />
          </>
        );
      }

      const r = await render(<Test />);
      // Then the hidden selected group row is not displayed initially, as there is no filter applied
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name | Value |
        | ---- | ----- |
        | foo  | 1     |
        "
      `);
      // When clicking the replace button to simulate server-side filtering
      click(r.replace);
      // Then the hidden selected group row is displayed with the missing row's data
      click(r.chevronRight);
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                            | Value |
        | ----------------------------------------------- | ----- |
        | 1 Row Hidden This row is hidden due to filters. |
        | foo                                             | 1     |
        | bar                                             | 2     |
        "
      `);
    });

    it("displays hidden selected rows when filtering client side", async () => {
      // Given the table with a filter applied and rows selected
      const columns = [nameColumn, valueColumn];
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
        { kind: "data", id: "3", data: { name: "biz", value: 3 }, initSelected: true },
      ];
      const r = await render(<GridTable columns={columns} rows={rows} filter="foo" />);
      // Then the hidden selected group row is displayed, and initially collapsed
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                          | Value |
        | --------------------------------------------- | ----- |
        | 2 Rows Hidden Rows are hidden due to filters. |
        | foo                                           | 1     |
        "
      `);

      // When clicking the expand button
      click(r.chevronRight);
      // Then the hidden selected group row is expanded
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                          | Value |
        | --------------------------------------------- | ----- |
        | 2 Rows Hidden Rows are hidden due to filters. |
        | bar                                           | 2     |
        | biz                                           | 3     |
        | foo                                           | 1     |
        "
      `);
    });

    it("sorts hidden selected rows independently from visible rows", async () => {
      // Given the table with a filter applied and rows selected
      const columns = [nameColumn, valueColumn];
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
        { kind: "data", id: "3", data: { name: "biz", value: 3 }, initSelected: true },
      ];
      const r = await render(
        <GridTable columns={columns} rows={rows} filter="bar" sorting={{ on: "client", initial: ["value", "DESC"] }} />,
      );

      // When clicking the expand button
      click(r.chevronRight);
      // Then the hidden selected group row is sorted independently of visible rows
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                          | Value |
        | --------------------------------------------- | ----- |
        | 2 Rows Hidden Rows are hidden due to filters. |
        | biz                                           | 3     |
        | foo                                           | 1     |
        | bar                                           | 2     |
        "
      `);
    });

    it("reverts the hidden selected group collapse state once removed", async () => {
      // Given a filterable table with rows selected
      function Test() {
        const columns = [nameColumn, valueColumn];
        const rows: GridDataRow<Row>[] = [
          simpleHeader,
          { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
          { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
        ];
        const [filter, setFilter] = useState("foo");
        return (
          <>
            <input type="text" data-testid="filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <GridTable columns={columns} rows={rows} filter={filter} />
          </>
        );
      }
      const r = await render(<Test />);
      // Then the hidden selected group row is initially collapsed
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                            | Value |
        | ----------------------------------------------- | ----- |
        | 1 Row Hidden This row is hidden due to filters. |
        | foo                                             | 1     |
        "
      `);
      // When clicking the expand button
      click(r.chevronRight);
      // Then the hidden selected group row is expanded
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                            | Value |
        | ----------------------------------------------- | ----- |
        | 1 Row Hidden This row is hidden due to filters. |
        | bar                                             | 2     |
        | foo                                             | 1     |
        "
      `);
      // When removing the filter
      type(r.filter, "");
      // Then the hidden selected group row is removed
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name | Value |
        | ---- | ----- |
        | foo  | 1     |
        | bar  | 2     |
        "
      `);
      // When applying a filter again
      await typeAndWait(r.filter, "bar");
      // Then the hidden selected group row is reintroduced in its collapsed state
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name                                            | Value |
        | ----------------------------------------------- | ----- |
        | 1 Row Hidden This row is hidden due to filters. |
        | bar                                             | 2     |
        "
      `);
    });

    it("removes the hidden selected group row when all selected rows are removed", async () => {
      // Given the table with a filter applied and rows selected
      const columns = [selectColumn<Row>(), nameColumn, valueColumn];
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
        { kind: "data", id: "3", data: { name: "biz", value: 3 }, initSelected: true },
      ];
      const r = await render(
        <GridTable columns={columns} rows={rows} filter="bar" sorting={{ on: "client", initial: ["value", "DESC"] }} />,
      );
      // When deselecting the kept rows
      click(r.chevronRight);
      expect(cell(r, 1, 0)).toHaveTextContent("2 Rows Hidden Rows are hidden due to filters.");
      click(r.select_1);
      expect(cell(r, 1, 0)).toHaveTextContent("1 Row Hidden This row is hidden due to filters.");
      click(r.select_1);
      // Then the hidden selected group row is removed
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | on Name | Value |
        | ------- | ----- |
        | on bar  | 2     |
        "
      `);
    });

    it("updates the selected state of the header and parent rows when rows are hidden", async () => {
      // Given the GridTable with nested rows
      function Test() {
        const rows: GridDataRow<NestedRow>[] = [
          simpleHeader,
          {
            id: "p1",
            kind: "parent",
            data: { name: "p1" },
            children: [
              { id: "c1", kind: "child", data: { name: "c1" } },
              { id: "c2", kind: "child", data: { name: "c2" } },
              { id: "c3", kind: "child", data: { name: "c3" } },
            ],
          },
        ];
        const [filter, setFilter] = useState("");
        return (
          <>
            <input type="text" data-testid="filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <GridTable columns={nestedColumns} rows={rows} filter={filter} />
          </>
        );
      }

      const r = await render(<Test />);
      // When selecting two of the three children
      click(r.select_2);
      click(r.select_3);
      // Then the header and parent row is partially selected
      expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");

      // When applying a filter to hide the unselected row
      type(r.filter, "c1");
      // Then the header and parent rows match the selected state of the visible rows
      expect(cellAnd(r, 0, 1, "select")).toBeChecked();
      expect(cellAnd(r, 2, 1, "select")).toBeChecked();
      // When deselecting the visible row
      click(r.select_2);

      // Then the parent row is now unchecked (respecting only the matched rows), but the header is still partially
      // selected as it takes into consideration the kept selected rows
      expect(cellAnd(r, 0, 1, "select")).toHaveAttribute("data-indeterminate", "true");
      expect(cellAnd(r, 2, 1, "select")).not.toBeChecked();

      // And when clearing the filter
      type(r.filter, "");
      // Then the parent row becomes partially selected now that the selected row is no longer "kept"
      expect(cellAnd(r, 1, 1, "select")).toHaveAttribute("data-indeterminate", "true");
    });

    it("hides parent rows in the kept group unless they define inferSelected as false", async () => {
      // Given nested rows with two parents - one that sets `inferSelectedState: false`.
      // And all rows are selected, and a filter is applied that matches none of the rows
      const rows: GridDataRow<NestedRow>[] = [
        simpleHeader,
        {
          id: "p1",
          kind: "parent",
          data: { name: "p1" },
          initSelected: true,
          children: [{ id: "c1", kind: "child", data: { name: "c1" }, initSelected: true }],
        },
        {
          id: "p2",
          kind: "parent",
          data: { name: "p2" },
          inferSelectedState: false,
          initSelected: true,
          children: [{ id: "c2", kind: "child", data: { name: "c2" }, initSelected: true }],
        },
      ];
      const r = await render(<GridTable columns={nestedColumns} rows={rows} filter="no-match" />);
      // And expand the kept group
      click(r.chevronRight);
      // Then the kept group will contain `p2`, but not `p1`.
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | -                                             | on Name |
        | --------------------------------------------- | ------- |
        | 3 Rows Hidden Rows are hidden due to filters. |
        | -                                             | on c1   |
        | -                                             | on p2   |
        | -                                             | on c2   |
        | No rows found.                                |
        "
      `);
    });

    it("unselects all kept selected rows when deselecting the header", async () => {
      // Given selected rows and a filter applied to show the kept selected group
      const columns = [selectColumn<Row>(), nameColumn, valueColumn];
      const rows: GridDataRow<Row>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { name: "foo", value: 1 }, initSelected: true },
        { kind: "data", id: "2", data: { name: "bar", value: 2 }, initSelected: true },
      ];
      const r = await render(<GridTable columns={columns} rows={rows} filter="bar" />);
      // Then the kept selected group is shown
      expect(cell(r, 1, 0)).toHaveTextContent("1 Row Hidden This row is hidden due to filters.");
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | on Name                                         | Value |
        | ----------------------------------------------- | ----- |
        | 1 Row Hidden This row is hidden due to filters. |
        | on bar                                          | 2     |
        "
      `);
      // Then the header is fully selected
      expect(r.select_0).toHaveAttribute("data-indeterminate", "false");
      // When deselecting the header
      click(r.select_0);
      // Then the kept selected group is hidden
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | on Name | Value |
        | ------- | ----- |
        | on bar  | 2     |
        "
      `);
    });
  });

  describe("deleting rows", () => {
    it("deletes a row", async () => {
      // Given a table with the ability to delete rows
      const api: MutableRefObject<GridTableApi<Row> | undefined> = { current: undefined };
      function TestComponent() {
        const _api = useGridTableApi<Row>();
        api.current = _api;
        const [rows, setRows] = useState<GridDataRow<Row>[]>([
          simpleHeader,
          { kind: "data", id: "1", data: { name: "foo", value: 1 } },
          { kind: "data", id: "2", data: { name: "bar", value: 2 } },
        ]);
        return (
          <>
            <button
              onClick={() => {
                setRows((rows) => rows.filter((r) => !_api.getSelectedRowIds().includes(r.id)));
                _api.deleteRows(_api.getSelectedRowIds());
              }}
              data-testid="deleteRows"
            />
            <GridTable columns={[selectColumn<Row>(), ...columns]} rows={rows} api={_api} />
          </>
        );
      }
      const r = await render(<TestComponent />);
      // The table has two rows and a header
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | on Name | Value |
        | ------- | ----- |
        | on foo  | 1     |
        | on bar  | 2     |
        "
      `);
      // When selecting a row
      click(r.select_1);
      // And clicking the delete button
      click(r.deleteRows);
      // Then it is removed from the table
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | on Name | Value |
        | ------- | ----- |
        | on bar  | 2     |
        "
      `);
    });
  });

  it("rejects cycles in rows", async () => {
    // Given a parent that is its own child
    const rows: GridDataRow<NestedRow>[] = [
      {
        ...{ kind: "parent", id: "p1", data: { name: "parent 1" } },
        children: [{ kind: "parent", id: "p1", data: { name: "child p1c1" } }],
      },
    ];
    // Then we reject it
    const p = render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    await expect(p).rejects.toThrow("Duplicate row id p1");
  });

  it("rejects duplicates in rows", async () => {
    // Given an id that is duplicated within the same kind
    const rows: GridDataRow<NestedRow>[] = [
      { kind: "parent", id: "p1", data: { name: "parent 1" } },
      { kind: "parent", id: "p1", data: { name: "parent 1" } },
    ];
    // Then we reject it
    const p = render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    await expect(p).rejects.toThrow("Duplicate row id p1");
  });

  it("rejects duplicate ids even if different kinds", async () => {
    // Given an id that is duplicated even across kinds
    const rows: GridDataRow<NestedRow>[] = [
      { kind: "parent", id: "1", data: { name: "parent 1" } },
      { kind: "child", id: "1", data: { name: "child 1" } },
    ];
    // Then we reject it
    const p = render(<GridTable<NestedRow> columns={nestedColumns} rows={rows} />);
    await expect(p).rejects.toThrow("Duplicate row id 1");
  });

  it("can download csvs", async () => {
    let api: GridTableApi<Row> | undefined;

    function amountGridCellContent(amount: number): GridCellContent {
      return {
        content: <div />,
        value: amount,
      };
    }

    const columns: GridColumn<Row>[] = [
      // Given a column returns JSX, but defines a `sortValue`
      { header: "Name", data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }) },
      // And a column returns a number
      { header: "Value", data: ({ value }) => value },
      // And a column returns a string
      { header: "Value", data: ({ value }) => String(value) },
      // And a column returns a string with a comma in it
      { header: "Value", data: ({ value }) => `${value},${value}` },
      // And a column returns a string with a quote in it
      { header: "Value", data: ({ value }) => `a quoted "${value}" value` },
      // And a column returns when it's a grid cell contect
      { header: "GridCellValue", data: ({ value }) => (isDefined(value) ? amountGridCellContent(value) : value) },
      // And a column returns undefined
      { header: "Value", data: () => undefined },
      // And a column returns JSX with nothing else
      { header: "Action", data: () => <div>Actions</div>, isAction: true },
    ];

    const csvRows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "foo", value: 1 } },
      { kind: "data", id: "2", data: { name: "bar", value: 2 } },
      { kind: "data", id: "3", data: { name: "zeroname", value: 0 } },
      { kind: "data", id: "4", data: { name: "nullname", value: null } },
      { kind: "data", id: "5", data: { name: "undefname", value: undefined } },
    ];

    function Test() {
      api = useGridTableApi<Row>();
      return <GridTable<Row> api={api} columns={columns} rows={csvRows} />;
    }

    await render(<Test />);

    expect((api as GridTableApiImpl<Row>).generateCsvContent()).toEqual([
      "Name,Value,Value,Value,Value,GridCellValue,Value",
      `foo,1,1,"1,1","a quoted ""1"" value",1,`,
      `bar,2,2,"2,2","a quoted ""2"" value",2,`,
      `zeroname,0,0,"0,0","a quoted ""0"" value",0,`,
      `nullname,,null,"null,null","a quoted ""null"" value",,`,
      `undefname,,undefined,"undefined,undefined","a quoted ""undefined"" value",,`,
    ]);
  });

  it("can download csvs with extra rows", async () => {
    let api: GridTableApi<Row> | undefined;
    // Given a table with 1 column
    const columns: GridColumn<Row>[] = [{ header: "Value", data: ({ value }) => value }];
    // And just 1 extra csv rows that adds a header
    const extraCsvRows: string[][] = [["Report Title", "From: here", `To: "there"...`]];
    function Test() {
      api = useGridTableApi<Row>();
      return <GridTable<Row> api={api} columns={columns} rows={rows} csvPrefixRows={extraCsvRows} />;
    }
    await render(<Test />);
    // When we generate the csv, then the extra rows are included
    expect((api as GridTableApiImpl<Row>).generateCsvContent()).toEqual([
      `Report Title,From: here,"To: ""there""..."`,
      "Value",
      "1",
      "2",
    ]);
  });

  it("can download csvs with extra columns", async () => {
    let api: GridTableApi<Row> | undefined;
    // Given a table with two columns
    const columns: GridColumn<Row>[] = [
      { header: "Value", data: ({ value }) => value },
      // And the 2nd wants to be shown only in the csv download
      { header: "CSVOnly", data: ({ value }) => `${(value ?? 0) * 2}`, showIn: "csv" },
    ];
    function Test() {
      api = useGridTableApi<Row>();
      return <GridTable<Row> api={api} columns={columns} rows={rows} />;
    }
    const r = await render(<Test />);
    // When we generate the csv, then the extra rows are included
    expect((api as GridTableApiImpl<Row>).generateCsvContent()).toEqual(["Value,CSVOnly", "1,2", "2,4"]);
    // But the 2nd column is not shown in the UI
    expect(cell(r, 1, 0)).toHaveTextContent("1");
    expect(cell(r, 1, 1)).toBeUndefined();
  });

  it("shows a column tooltip on the header", async () => {
    // Given a column tooltip
    const columnsWithTooltip: GridColumn<Row>[] = [
      { id: "name", header: "Name", data: ({ name }) => name, tooltip: "What name means" },
      valueColumn,
    ];
    const r = await render(
      <GridTable
        columns={columnsWithTooltip}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 1 } }]}
      />,
    );
    // Then only the header shows the icon
    expect(r.columnTooltip_tooltip).toHaveAttribute("title", "What name means");
  });

  it("calls the column tooltip on click", async () => {
    // Given a column tooltip callback
    const onTooltip = vi.fn();
    const columnsWithTooltip: GridColumn<Row>[] = [
      { id: "name", header: "Name", data: ({ name }) => name, tooltip: onTooltip },
      valueColumn,
    ];
    const r = await render(
      <GridTable
        columns={columnsWithTooltip}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 1 } }]}
      />,
    );
    // When the info icon is clicked
    click(r.columnTooltip);
    // Then the callback runs
    expect(onTooltip).toHaveBeenCalledTimes(1);
    // And the button is named for screen readers
    expect(r.columnTooltip).toHaveAttribute("aria-label", "Name information");
  });

  it("doesn't sort when a column tooltip is clicked", async () => {
    // Given a sortable column whose tooltip runs on click, and no initial sort
    const onTooltip = vi.fn();
    const r = await render(
      <GridTable
        columns={[{ id: "name", header: "Name", data: ({ name }) => name, tooltip: onTooltip }, valueColumn]}
        sorting={{ on: "client", initial: undefined }}
        rows={[
          simpleHeader,
          { kind: "data", id: "2", data: { name: "b", value: 2 } },
          { kind: "data", id: "1", data: { name: "a", value: 3 } },
          { kind: "data", id: "3", data: { name: "c", value: 1 } },
        ]}
      />,
    );
    // When the info icon is clicked
    click(r.columnTooltip);
    // Then the tooltip runs and the rows stay in their original order
    expect(onTooltip).toHaveBeenCalledTimes(1);
    expect(cell(r, 1, 0)).toHaveTextContent("b");
    expect(cell(r, 2, 0)).toHaveTextContent("a");
    expect(cell(r, 3, 0)).toHaveTextContent("c");
  });

  it("prefers a header cell tooltip over the column tooltip", async () => {
    // Given a header cell tooltip and a column tooltip
    const onTooltip = vi.fn();
    const columnsWithTooltip: GridColumn<Row>[] = [
      {
        id: "name",
        header: () => ({ content: "Name", tooltip: "From the cell" }),
        data: ({ name }) => name,
        tooltip: onTooltip,
      },
      valueColumn,
    ];
    // When the table renders
    const r = await render(
      <GridTable
        columns={columnsWithTooltip}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "a", value: 1 } }]}
      />,
    );
    // Then only the cell tooltip is shown
    expect(r.infoCircle_tooltip).toHaveAttribute("title", "From the cell");
    expect(r.query.columnTooltip).toBeNull();
  });

  it("doesn't add a column tooltip to select or collapse columns", async () => {
    // Given action columns, whose method-missing proxy answers any key
    const columns = [selectColumn<Row>(), collapseColumn<Row>(), nameColumn];
    // When the table renders
    const r = await render(<GridTable columns={columns} rows={[simpleHeader]} />);
    // Then those headers have no info icon
    expect(r.query.columnTooltip).toBeNull();
  });

  it("renders the select checkbox and collapse toggle in the first content cell", async () => {
    // Given a nested table with both controls
    type NestRow =
      | { kind: "header"; id: string; data: undefined }
      | { kind: "totals"; id: string; data: undefined }
      | { kind: "data"; id: string; data: { name: string; value: string } };
    const columns: GridColumn<NestRow>[] = [
      selectColumn<NestRow>(),
      collapseColumn<NestRow>(),
      { id: "name", header: "Project", data: ({ name }) => name, totals: () => "Total", align: "right" },
      { id: "value", header: "Elevation", data: ({ value }) => value, totals: () => "1" },
    ];
    const rows: GridDataRow<NestRow>[] = [
      { kind: "header", id: "header", data: undefined },
      { kind: "totals", id: "totals", data: undefined },
      {
        kind: "data",
        id: "market",
        data: { name: "Market A", value: "Text cell" },
        children: [
          {
            kind: "data",
            id: "leaf",
            data: { name: "Leaf", value: "Text cell" },
          },
          {
            kind: "data",
            id: "parent",
            data: { name: "Parent", value: "Text cell" },
            children: [{ kind: "data", id: "child", data: { name: "Child1", value: "Text cell" } }],
          },
        ],
      },
    ];

    // When the table renders
    const r = await render(<GridTable columns={columns} rows={rows} />);

    // Then the controls share the project cell, collapse before select, and the value column is the only other cell
    expect(cell(r, 2, 0).parentElement!.childNodes).toHaveLength(2);
    const headerCell = cell(r, 0, 0);
    expect(headerCell).toHaveTextContent("Project");
    expect(headerCell.querySelector("[data-testid='chevronsDown']")).toBeTruthy();
    expect(headerCell.querySelector("[data-testid='select']")).toBeTruthy();
    const headerIds = [...headerCell.querySelectorAll("[data-testid]")].map((el) => el.getAttribute("data-testid"));
    expect(headerIds.indexOf("chevronsDown")).toBeLessThan(headerIds.indexOf("select"));
    expect(cell(r, 0, 1).querySelector("[data-testid='select']")).toBeNull();

    // And totals omit both controls
    const totalsCell = cell(r, 1, 0);
    expect(totalsCell).toHaveTextContent("Total");
    expect(totalsCell.querySelector("[data-testid='select']")).toBeNull();
    expect(totalsCell.querySelector("[data-testid='chevronDown']")).toBeNull();
    expect(totalsCell.querySelector("[aria-hidden='true']")).toBeNull();

    // And each row draws its chevron only when it has children. Type and indent are covered by the nested stories.
    const marketCell = cell(r, 2, 0);
    expect(marketCell).toHaveTextContent("Market A");
    expect(marketCell.querySelector("[data-testid='chevronDown']")).toBeTruthy();
    expect(marketCell.firstElementChild).toHaveStyle({ justifyContent: "flex-end" });

    const parentCell = cell(r, 4, 0);
    expect(parentCell.querySelector("[data-testid='chevronDown']")).toBeTruthy();

    // A sibling with no children keeps the chevron's width, so its checkbox lines up with the parent's.
    const leafCell = cell(r, 3, 0);
    expect(leafCell).toHaveTextContent("Leaf");
    expect(leafCell.querySelector("[data-testid='chevronDown']")).toBeNull();
    expect(leafCell.querySelector("[data-testid='select']")).toBeTruthy();
    expect(leafCell.querySelector("[aria-hidden='true']")).toHaveStyle({ width: "28px" });

    const childCell = cell(r, 5, 0);
    expect(childCell).toHaveTextContent("Child1");
    expect(childCell.querySelector("[data-testid='chevronDown']")).toBeNull();
    expect(childCell.querySelector("[data-testid='select']")).toBeTruthy();
  });

  it("reserves the chevron width when a collapsible row has no children", async () => {
    // Given a nested table with chevrons and no checkboxes
    type NestRow =
      { kind: "header"; id: string; data: undefined } | { kind: "data"; id: string; data: { name: string } };
    const columns: GridColumn<NestRow>[] = [
      collapseColumn<NestRow>(),
      { id: "name", header: "Project", data: ({ name }) => name },
    ];
    const rows: GridDataRow<NestRow>[] = [
      { kind: "header", id: "header", data: undefined },
      {
        kind: "data",
        id: "grandparent",
        data: { name: "Grandparent" },
        children: [
          { kind: "data", id: "leaf", data: { name: "Parent, no children" } },
          {
            kind: "data",
            id: "parent",
            data: { name: "Parent with children" },
            children: [{ kind: "data", id: "child", data: { name: "Child 1" } }],
          },
        ],
      },
    ];

    // When the table renders
    const r = await render(<GridTable columns={columns} rows={rows} />);

    // Then a childless row holds the chevron's width, so its label starts where the sibling's label does
    const leafCell = cell(r, 2, 0);
    const parentCell = cell(r, 3, 0);
    expect(leafCell.querySelector("[data-testid='chevronDown']")).toBeNull();
    expect(leafCell.querySelector("[data-testid='select']")).toBeNull();
    expect(parentCell.querySelector("[data-testid='chevronDown']")).toBeTruthy();
    expect(leafCell.querySelector("[aria-hidden='true']")).toHaveStyle({ width: "28px" });
  });

  it("does not render a chevron when there is no collapse column", async () => {
    // Given a nested table with checkboxes and no chevrons
    type NestRow =
      { kind: "header"; id: string; data: undefined } | { kind: "data"; id: string; data: { name: string } };
    const columns: GridColumn<NestRow>[] = [
      selectColumn<NestRow>(),
      { id: "name", header: "Project", data: ({ name }) => name },
    ];
    const rows: GridDataRow<NestRow>[] = [
      { kind: "header", id: "header", data: undefined },
      {
        kind: "data",
        id: "parent",
        data: { name: "Parent" },
        children: [{ kind: "data", id: "child", data: { name: "Child" } }],
      },
    ];

    // When the table renders
    const r = await render(<GridTable columns={columns} rows={rows} />);

    // Then there is no chevron. Indent and type for this case are covered by the nested stories.
    expect(cell(r, 2, 0).querySelector("[data-testid='chevronDown']")).toBeNull();
  });

  it("rejects an onClick on the header row", async () => {
    // Given a header row whose onClick is a link
    const linkRows: GridDataRow<Row>[] = [{ ...simpleHeader, onClick: "/header" }, ...rows.slice(1)];
    // When rendered
    const p = render(<GridTable columns={columns} rows={linkRows} />);
    // Then we reject it
    await expect(p).rejects.toThrow("Row header header is a reserved row kind, so it can't have an onClick");
  });

  it("updates a row's link when only the link changes", async () => {
    // Given rows that link to /a
    const r = await render(<GridTable columns={columns} rows={withRowOnClick(() => "/a")} />, withRouter());
    // When the rows are rebuilt with the same data but a new link
    await r.rerender(<GridTable columns={columns} rows={withRowOnClick(() => "/b")} />);
    // Then the row links to /b
    expect(cell(r, 1, 0)).toHaveAttribute("href", "/b");
  });

  it("calls a row's onClick after it changes from a link to a function", async () => {
    // Given rows that link to /a
    const r = await render(<GridTable columns={columns} rows={withRowOnClick(() => "/a")} />, withRouter());
    // And the rows are rebuilt with the same data but a function onClick
    const onClick = vi.fn();
    await r.rerender(<GridTable columns={columns} rows={withRowOnClick(() => onClick)} />);
    // When clicking a row
    click(cell(r, 1, 0));
    // Then the function fires
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("calls the latest onClick after rows are rebuilt with the same data", async () => {
    // Given rows with an onClick
    const first = vi.fn();
    const r = await render(<GridTable columns={columns} rows={withRowOnClick(() => first)} />);
    // And the rows are rebuilt with the same data but a new onClick
    const second = vi.fn();
    await r.rerender(<GridTable columns={columns} rows={withRowOnClick(() => second)} />);
    // When clicking a row
    click(cell(r, 1, 0));
    // Then the new onClick fires, not the first one
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  describe("row drag", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("reorders a row under the same parent from the keyboard", async () => {
      // Given two draggable siblings
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When the first row moves down one slot and the drag commits
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      expect(r.rowDropPlaceholder).toBeInTheDocument();
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then the drop event carries the moved row, flat order, and rebuilt rows
      expect(onDrop).toHaveBeenCalledWith({
        row: { kind: "data", id: "a", data: { name: "A" } },
        order: [
          { id: "g1", parentId: undefined },
          { id: "b", parentId: "g1" },
          { id: "a", parentId: "g1" },
          { id: "g2", parentId: undefined },
          { id: "c", parentId: "g2" },
        ],
        rows: [
          { kind: "header", id: "header", data: undefined },
          {
            kind: "group",
            id: "g1",
            data: { name: "G1" },
            children: [
              { kind: "data", id: "b", data: { name: "B" } },
              { kind: "data", id: "a", data: { name: "A" } },
            ],
          },
          {
            kind: "group",
            id: "g2",
            data: { name: "G2" },
            children: [{ kind: "data", id: "c", data: { name: "C" } }],
          },
        ],
      });
      expect(r.query.rowDropPlaceholder).toBeNull();
    });

    it("moves a row into another group from the keyboard", async () => {
      // Given a row in the first group
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When it moves down past its sibling into the next group
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then it belongs to the second group, ahead of that group's row
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "a", parentId: "g2" },
        { id: "c", parentId: "g2" },
      ]);
    });

    it("drops into an empty group and skips a group that refuses drops", async () => {
      // Given a refusing group and an empty accepting group
      const onDrop = vi.fn();
      const rows = dragRows();
      rows.push({
        kind: "group",
        id: "g3",
        data: { name: "G3" },
        children: [],
      });
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={rows}
          dragAndDrop={{
            onDrop,
            canDrag: (row) => row.kind !== "group",
            canDropInto: (row) => row.id !== "g2",
          }}
        />,
      );

      // When the row moves past its sibling into the empty group
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then it lands in the empty group and the refusing group is unchanged
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "c", parentId: "g2" },
        { id: "g3", parentId: undefined },
        { id: "a", parentId: "g3" },
      ]);
    });

    it("moves a parent together with its children at the same level", async () => {
      // Given a table where top-level groups are draggable by default
      const onDrop = vi.fn();
      const r = await render(<GridTable columns={dragColumns()} rows={dragRows()} dragAndDrop={{ onDrop }} />);

      // When the group moves down one slot and the drag commits
      fireEvent.keyDown(dragHandle(r, "g1"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "g1"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "g1"), { key: "Enter" });

      // Then the group reorders after g2 at the root level, with its children still inside it
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g2", parentId: undefined },
        { id: "c", parentId: "g2" },
        { id: "g1", parentId: undefined },
        { id: "a", parentId: "g1" },
        { id: "b", parentId: "g1" },
      ]);
    });

    it("draws the gap below an expanded group's last child", async () => {
      // Given a draggable group that is grabbed from the keyboard
      const onDrop = vi.fn();
      const r = await render(<GridTable columns={dragColumns()} rows={dragRows()} dragAndDrop={{ onDrop }} />);
      fireEvent.keyDown(dragHandle(r, "g1"), { key: " " });

      // When it moves to the slot after the second group
      fireEvent.keyDown(dragHandle(r, "g1"), { key: "ArrowDown" });

      // Then the gap sits below the group's last visible child, not between the group and its children
      expect(r.rowDropPlaceholder.previousElementSibling).toBe(rowElement(r, "c"));
      fireEvent.keyDown(dragHandle(r, "g1"), { key: "Enter" });
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g2", parentId: undefined },
        { id: "c", parentId: "g2" },
        { id: "g1", parentId: undefined },
        { id: "a", parentId: "g1" },
        { id: "b", parentId: "g1" },
      ]);
    });

    it("cancels a keyboard drag without calling onDrop", async () => {
      // Given a drag that has a slot
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      expect(r.rowDropPlaceholder).toBeInTheDocument();

      // When the drag is cancelled
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Escape" });

      // Then the placeholder leaves and the drop is not committed
      expect(r.query.rowDropPlaceholder).toBeNull();
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("cancels a keyboard drag when focus leaves the handle", async () => {
      // Given a drag that has a slot
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });

      // When focus moves off the handle
      fireEvent.focusOut(dragHandle(r, "a"));

      // Then the placeholder leaves, and Enter has nothing to commit
      expect(r.query.rowDropPlaceholder).toBeNull();
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("drops the row at the gap nearest the pointer", async () => {
      // Given rows laid out 40px apart, and a row grabbed by the pointer
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      mockRowTops({ header: 0, g1: 40, a: 80, b: 120, g2: 160, c: 200 });

      // When the pointer moves to just above the second group's only row and is released
      fireEvent.pointerDown(dragHandle(r, "a"), { button: 0, clientY: 90 });
      fireEvent.pointerMove(document, { clientY: 190 });
      fireEvent.pointerUp(document, { clientY: 190 });

      // Then the row lands above that row, in the second group
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "a", parentId: "g2" },
        { id: "c", parentId: "g2" },
      ]);
    });

    it("cancels a pointer drag when the pointer is cancelled", async () => {
      // Given a pointer drag that has moved onto a slot
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      mockRowTops({ header: 0, g1: 40, a: 80, b: 120, g2: 160, c: 200 });
      fireEvent.pointerDown(dragHandle(r, "a"), { button: 0, clientY: 90 });
      fireEvent.pointerMove(document, { clientY: 190 });
      expect(r.rowDropPlaceholder).toBeInTheDocument();

      // When the browser cancels the pointer
      fireEvent.pointerCancel(document);

      // Then the placeholder leaves, and a later release drops nothing
      expect(r.query.rowDropPlaceholder).toBeNull();
      fireEvent.pointerUp(document, { clientY: 190 });
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("does not start a drag while the table is filtered", async () => {
      // Given a table filtered by a search
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
          filter="A"
        />,
      );

      // When a keyboard drag is attempted
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then the handle is disabled, says why, and nothing is dropped
      expect(dragHandle(r, "a")).toHaveAttribute("aria-disabled", "true");
      expect(dragHandle(r, "a")).toHaveAttribute("title", "Clear the search to reorder rows");
      expect(r.query.rowDropPlaceholder).toBeNull();
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("explains why the handle is disabled while a client-side sort is active", async () => {
      // Given a table sorted on the client
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
          sorting={{ on: "client", initial: ["name", "ASC"] }}
        />,
      );

      // When the user tries to grab a row
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });

      // Then the handle is disabled with the reason, and no drag starts
      expect(dragHandle(r, "a")).toHaveAttribute("aria-disabled", "true");
      expect(dragHandle(r, "a")).toHaveAttribute("title", "Clear the sort to reorder rows");
      expect(r.query.rowDropPlaceholder).toBeNull();
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("enables the handle when dragAndDrop is added after mount", async () => {
      // Given a table rendered without dragAndDrop
      const columns = dragColumns();
      const rows = dragRows();
      const r = await render(<GridTable columns={columns} rows={rows} />);
      expect(within(rowElement(r, "a")).queryByTestId("dragHandle")).toBeNull();

      // When dragAndDrop is provided on a later render
      r.rerender(<GridTable columns={columns} rows={rows} dragAndDrop={{ onDrop: vi.fn() }} />);

      // Then the handle renders and is enabled
      expect(dragHandle(r, "a")).not.toHaveAttribute("aria-disabled");
    });

    it("renders the drag handle inline in the first content cell with a spacer on non-draggable rows", async () => {
      // Given a table where groups are not draggable and data rows are draggable
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop: vi.fn(), canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When inspecting the rendered rows
      // Then dragAndDrop does not add a separate column, draggable rows show a handle, and header/non-draggable rows reserve space without a handle
      expect(row(r, 0).children).toHaveLength(1);
      expect(row(r, 0).querySelector("[aria-hidden]")).toBeInTheDocument();
      expect(within(rowElement(r, "g1")).queryByTestId("dragHandle")).toBeNull();
      expect(rowElement(r, "g1").querySelector("[aria-hidden]")).toHaveStyle({ width: "18px" });
      expect(within(rowElement(r, "g1")).getByText("G1")).toBeInTheDocument();
      expect(within(rowElement(r, "a")).getByTestId("dragHandle")).toBeInTheDocument();
      expect(within(rowElement(r, "a")).getByText("A")).toBeInTheDocument();
    });

    it("updates a row's handle when canDrag changes and the rows do not", async () => {
      // Given a table where every data row is draggable
      const rows = dragRows();
      const r = await render(
        <GridTable columns={dragColumns()} rows={rows} dragAndDrop={{ onDrop: vi.fn(), canDrag: () => true }} />,
      );
      expect(within(rowElement(r, "b")).getByTestId("dragHandle")).toBeInTheDocument();

      // When canDrag starts rejecting row B on a re-render with the same rows
      r.rerender(
        <GridTable
          columns={dragColumns()}
          rows={rows}
          dragAndDrop={{ onDrop: vi.fn(), canDrag: (row) => row.id !== "b" }}
        />,
      );

      // Then row B loses its handle
      expect(within(rowElement(r, "b")).queryByTestId("dragHandle")).toBeNull();
    });

    it("locks direct children of a group when canDropInto returns false", async () => {
      // Given a table where group g1 is locked by canDropInto
      const rows = dragRows();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={rows}
          dragAndDrop={{ onDrop: vi.fn(), canDropInto: (row) => row.id !== "g1" }}
        />,
      );

      // Then g1's children render the alignment spacer instead of a drag handle, while g2's children keep theirs
      expect(within(rowElement(r, "a")).queryByTestId("dragHandle")).toBeNull();
      expect(rowElement(r, "a").querySelector("[aria-hidden]")).toHaveStyle({ width: "18px" });
      expect(within(rowElement(r, "c")).getByTestId("dragHandle")).toBeInTheDocument();

      // When canDropInto unlocks g1 on a re-render with the same rows
      r.rerender(
        <GridTable columns={dragColumns()} rows={rows} dragAndDrop={{ onDrop: vi.fn(), canDropInto: () => true }} />,
      );

      // Then g1's children get their drag handle back
      expect(within(rowElement(r, "a")).getByTestId("dragHandle")).toBeInTheDocument();
    });

    it("supports per-row draggability callbacks on dragAndDrop.canDrag", async () => {
      // Given a dragAndDrop config that disables dragging on row B
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{
            onDrop: vi.fn(),
            canDrag: (row) => row.kind === "data" && row.data.name !== "B",
          }}
        />,
      );

      // When inspecting the data rows
      // Then rows A and C have handles while row B does not
      expect(within(rowElement(r, "a")).getByTestId("dragHandle")).toBeInTheDocument();
      expect(within(rowElement(r, "b")).queryByTestId("dragHandle")).toBeNull();
      expect(within(rowElement(r, "c")).getByTestId("dragHandle")).toBeInTheDocument();
    });

    it("optimistically keeps the dropped order across unrelated re-renders until props.rows changes order", async () => {
      // Given a controlled table whose onDrop does not immediately update props.rows
      const onDrop = vi.fn();
      const columns = dragColumns();
      const r = await render(
        <GridTable
          columns={columns}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When row A is dropped after row B
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then the DOM reflects the new order immediately
      expect(renderedDataRowIds(r)).toEqual(["g1", "b", "a", "g2", "c"]);

      // And when the parent re-renders with a fresh rows array in the old order (with updated row data)
      const refreshed = dragRows();
      refreshed[1].children![0] = { kind: "data", id: "a", data: { name: "A updated" } };
      r.rerender(
        <GridTable
          columns={columns}
          rows={refreshed}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // Then the optimistic order is preserved on top of the latest row data
      expect(renderedDataRowIds(r)).toEqual(["g1", "b", "a", "g2", "c"]);
      expect(within(rowElement(r, "a")).getByText("A updated")).toBeInTheDocument();

      // And once the server returns a new order, props.rows takes over
      const serverRows = dragRows();
      serverRows[1].children = [{ kind: "data", id: "a", data: { name: "A" } }];
      serverRows[2].children = [
        { kind: "data", id: "b", data: { name: "B" } },
        { kind: "data", id: "c", data: { name: "C" } },
      ];
      r.rerender(
        <GridTable
          columns={columns}
          rows={serverRows}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      expect(renderedDataRowIds(r)).toEqual(["g1", "a", "g2", "b", "c"]);
    });

    it("reverts the optimistic order when a promise returned from onDrop rejects", async () => {
      // Given a table whose onDrop returns a promise that will reject
      let rejectDrop!: (error: Error) => void;
      const onDrop = vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectDrop = reject;
          }),
      );
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When row A is dropped after row B
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });
      expect(renderedDataRowIds(r)).toEqual(["g1", "b", "a", "g2", "c"]);

      // And the mutation rejects
      await act(async () => {
        rejectDrop(new Error("save failed"));
        await Promise.resolve();
      });

      // Then the table reverts to the original props.rows order
      expect(renderedDataRowIds(r)).toEqual(["g1", "a", "b", "g2", "c"]);
    });

    it("reverts the optimistic order when onDrop throws synchronously", async () => {
      // Given a table whose onDrop throws synchronously
      const onDrop = vi.fn(() => {
        throw new Error("invalid move");
      });
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      let caught: Error | undefined;
      const onWindowError = (event: ErrorEvent) => {
        caught = event.error as Error;
        event.preventDefault();
      };
      window.addEventListener("error", onWindowError);

      try {
        // When row A is dropped after row B
        fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
        fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
        fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });
      } finally {
        window.removeEventListener("error", onWindowError);
      }

      // Then the error propagates and the table reverts to the original props.rows order
      expect(caught?.message).toBe("invalid move");
      expect(renderedDataRowIds(r)).toEqual(["g1", "a", "b", "g2", "c"]);
    });

    it("returns a row to its original position when dragged back over where it started", async () => {
      // Given a pointer drag that has moved onto another row's slot
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      mockRowTops({ header: 0, g1: 40, a: 80, b: 120, g2: 160, c: 200 });
      fireEvent.pointerDown(dragHandle(r, "a"), { button: 0, clientY: 90 });
      fireEvent.pointerMove(document, { clientY: 190 });
      expect(r.rowDropPlaceholder.nextElementSibling).toBe(rowElement(r, "c"));

      // When the pointer moves back over the row's starting position and releases
      fireEvent.pointerMove(document, { clientY: 95 });
      expect(r.rowDropPlaceholder.nextElementSibling).toBe(rowElement(r, "a"));
      fireEvent.pointerUp(document, { clientY: 95 });

      // Then the row stays put and onDrop is not called
      expect(r.query.rowDropPlaceholder).toBeNull();
      expect(onDrop).not.toHaveBeenCalled();
    });

    it("keeps a pointer drag alive and shifts targets when a scroll container scrolls", async () => {
      // Given a table inside a scrollable container and a pointer drag started on row a
      const onDrop = vi.fn();
      const r = await render(
        <div data-testid="scroller">
          <GridTable
            columns={dragColumns()}
            rows={dragRows()}
            dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
          />
        </div>,
      );
      mockRowTops({ header: 0, g1: 40, a: 80, b: 120, g2: 160, c: 200 });
      fireEvent.pointerDown(dragHandle(r, "a"), { button: 0, clientY: 90 });

      // When the container scrolls down 100px while the pointer stays at y = 90 (now aligned with c's top at 200 - 100 = 100)
      const scroller = r.scroller;
      scroller.scrollTop = 100;
      fireEvent.scroll(scroller);
      expect(r.rowDropPlaceholder).toBeInTheDocument();
      fireEvent.pointerUp(document, { clientY: 90 });

      // Then the drag commits at the scrolled-into-view slot before c
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "a", parentId: "g2" },
        { id: "c", parentId: "g2" },
      ]);
    });

    it("steps from the grabbed row's own position on the first ArrowDown", async () => {
      // Given a middle row with a legal slot above it (before a) and below it (before c in g2)
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When grabbed and moved down once from the keyboard
      fireEvent.keyDown(dragHandle(r, "b"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "b"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "b"), { key: "Enter" });

      // Then it moves one slot down (before c), not to the top of the table
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "a", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "b", parentId: "g2" },
        { id: "c", parentId: "g2" },
      ]);
    });

    it("steps from the grabbed row's own position on the first ArrowUp", async () => {
      // Given a middle row with a legal slot above it (before a) and below it (before c in g2)
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );

      // When grabbed and moved up once from the keyboard
      fireEvent.keyDown(dragHandle(r, "b"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "b"), { key: "ArrowUp" });
      fireEvent.keyDown(dragHandle(r, "b"), { key: "Enter" });

      // Then it moves one slot up (before a), not to the bottom of the table
      expect(onDrop.mock.calls[0][0].order).toEqual([
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "a", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "c", parentId: "g2" },
      ]);
    });

    it("disables dragging while any row is pinned and re-enables once unpinned", async () => {
      // Given a draggable table where one row is pinned
      const api = new GridTableApiImpl<DragRow>();
      const onDrop = vi.fn();
      const r = await render(
        <GridTable
          api={api}
          columns={dragColumns()}
          rows={dragRows()}
          dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
        />,
      );
      act(() => api.pinRow("c"));

      // When the user tries to grab another row
      fireEvent.keyDown(dragHandle(r, "a"), { key: " " });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "ArrowDown" });
      fireEvent.keyDown(dragHandle(r, "a"), { key: "Enter" });

      // Then the handle is disabled with the pin reason and nothing drops
      expect(dragHandle(r, "a")).toHaveAttribute("aria-disabled", "true");
      expect(dragHandle(r, "a")).toHaveAttribute("title", "Unpin rows to reorder");
      expect(onDrop).not.toHaveBeenCalled();

      // And when the row is unpinned, the handle is enabled again
      act(() => api.unpinRow("c"));
      expect(dragHandle(r, "a")).not.toHaveAttribute("aria-disabled");
      expect(dragHandle(r, "a")).not.toHaveAttribute("title");
    });

    it("ignores scroll events from unrelated containers during a pointer drag", async () => {
      // Given a sibling scroll container beside the table and a pointer drag on row a
      const onDrop = vi.fn();
      const r = await render(
        <div>
          <div data-testid="sidebar" />
          <GridTable
            columns={dragColumns()}
            rows={dragRows()}
            dragAndDrop={{ onDrop, canDrag: (row) => row.kind !== "group" }}
          />
        </div>,
      );
      mockRowTops({ header: 0, g1: 40, a: 80, b: 120, g2: 160, c: 200 });
      fireEvent.pointerDown(dragHandle(r, "a"), { button: 0, clientY: 90 });

      // When the unrelated sibling scrolls more than once
      const sidebar = r.sidebar;
      sidebar.scrollTop = 50;
      fireEvent.scroll(sidebar);
      sidebar.scrollTop = 150;
      fireEvent.scroll(sidebar);
      fireEvent.pointerUp(document, { clientY: 90 });

      // Then the table's drop targets did not shift and the release is a no-op
      expect(onDrop).not.toHaveBeenCalled();
    });

    type DragRow =
      | { kind: "header"; id: string; data: undefined }
      | {
          kind: "group";
          id: string;
          data: { name: string };
          children?: GridDataRow<DragRow>[];
        }
      | { kind: "data"; id: string; data: { name: string } };

    function dragColumns(): GridColumn<DragRow>[] {
      return [
        column<DragRow>({
          header: "Name",
          group: ({ name }) => name,
          data: ({ name }) => name,
        }),
      ];
    }

    function dragRows(): GridDataRow<DragRow>[] {
      return [
        { kind: "header", id: "header", data: undefined },
        {
          kind: "group",
          id: "g1",
          data: { name: "G1" },
          children: [
            { kind: "data", id: "a", data: { name: "A" } },
            { kind: "data", id: "b", data: { name: "B" } },
          ],
        },
        {
          kind: "group",
          id: "g2",
          data: { name: "G2" },
          children: [{ kind: "data", id: "c", data: { name: "C" } }],
        },
      ];
    }

    function renderedDataRowIds(r: { container: HTMLElement }): string[] {
      return Array.from(r.container.querySelectorAll<HTMLElement>("[data-row-id]"))
        .map((el) => el.getAttribute("data-row-id")!)
        .filter((id) => id !== "header");
    }

    function dragHandle(r: { container: HTMLElement }, rowId: string): HTMLElement {
      return within(rowElement(r, rowId)).getByTestId("dragHandle");
    }

    /** Rows carry `data-row-id` so a test can find one row among its siblings. */
    function rowElement(r: { container: HTMLElement }, rowId: string): HTMLElement {
      const el = r.container.querySelector<HTMLElement>(`[data-row-id="${rowId}"]`);
      if (!el) throw new Error(`No rendered row ${rowId}`);
      return el;
    }

    /** Gives each row a 40px box at the given top, so pointer slots resolve to known gaps. */
    function mockRowTops(tops: Record<string, number>) {
      return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const top = tops[this.getAttribute("data-row-id") ?? ""] ?? 0;
        return { top, bottom: top + 40, left: 0, right: 100, width: 100, height: 40, x: 0, y: top } as DOMRect;
      });
    }
  });
});

/** The shared `rows`, with the `onClick` from `onClickFor` on each data row. */
function withRowOnClick(onClickFor: (row: GridDataRow<Row>) => GridDataRow<Row>["onClick"]): GridDataRow<Row>[] {
  return rows.map((row) => (row.kind === "data" ? { ...row, onClick: onClickFor(row) } : row));
}

function Collapse({ id }: { id: string }) {
  const { tableState } = useContext(TableStateContext);
  const icon = useComputed(() => (tableState.isCollapsed(id) ? "+" : "-"), [tableState]);
  return (
    <div onClick={() => tableState.toggleCollapsed(id)} data-testid="collapse">
      {icon}
    </div>
  );
}

function expectRenderedRows(...rowIds: string[]): void {
  expect(renderedNameColumn).toEqual(rowIds);
  // Reset as a side effect so the test's next call to `expectRenderedRows` will
  // include only the renders since the last assertion.
  renderedNameColumn = [];
}

function TestFilterAndSelect(props: {
  api: MutableRefObject<GridTableApi<NestedRow> | undefined>;
  rows: GridDataRow<NestedRow>[];
}) {
  const { api: apiRef, rows } = props;
  const api = useGridTableApi<NestedRow>();
  apiRef.current = api;
  const [filter, setFilter] = useState<string | undefined>("");
  return (
    <div>
      <TextField label="Filter" value={filter} onChange={setFilter} />
      <GridTable<NestedRow> api={api} columns={nestedColumns} rows={rows} filter={filter} />
    </div>
  );
}

function getAllRowIdsRows(ids: string[]): GridDataRow<Row>[] {
  return [
    simpleHeader,
    ...ids.map((id) => ({ kind: "data" as const, id, data: { name: `row ${id}`, value: Number(id) } })),
  ];
}

function TestAllRowIds(props: { api: GridTableApi<Row>; rows: GridDataRow<Row>[]; allRowIds: string[] }) {
  const { api, rows, allRowIds } = props;
  const columns = useMemo(() => [selectColumn<Row>(), nameColumn, valueColumn], []);
  return <GridTable<Row> api={api} columns={columns} rows={rows} allRowIds={allRowIds} />;
}

// ---- Card view ----

type CardData = { address: string; city: string; beds: string; bidOut: number; status: string };
type CardRow = SimpleHeaderAndData<CardData>;

describe("card view", () => {
  beforeEach(() => {
    setRunningInJest();
  });

  it("renders a card for each data row", async () => {
    // Given a title column and two data rows
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
      {
        kind: "data",
        id: "row2",
        data: { address: "456 Oak Ave", city: "Dallas", beds: "4", bidOut: 30, status: "Pending" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then each data row produces a card with its title
    expect(r.tableCard_title_0).toHaveTextContent("123 Main St");
    expect(r.tableCard_title_1).toHaveTextContent("456 Oak Ave");
  });

  it("does not render the header row as a card", async () => {
    // Given a title column with a header row and one data row
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then only the data row produces a card, not the header
    expect(r.tableCard_title).toBeInTheDocument();
    expect(r.queryAllByTestId("tableCard").length).toBe(1);
  });

  it("renders cardEyebrowSlot text", async () => {
    // Given a title column and an eyebrow column
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
      column<CardRow>({
        id: "city",
        header: "City",
        data: ({ city }) => ({ content: city, value: city, cardSlot: cardEyebrowSlot(city) }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then the eyebrow text appears on the card
    expect(r.tableCard_eyebrow).toHaveTextContent("Austin");
  });

  it("renders cardDataBlockSlot with provided label", async () => {
    // Given a title column and a data block column
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
      column<CardRow>({
        id: "beds",
        header: "Beds",
        data: ({ beds }) => ({
          content: beds,
          value: beds,
          cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }),
        }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then the data block shows the label and value
    expect(r.tableCard_beds).toHaveTextContent("Beds:3");
  });

  it("renders cardDataBlockSlot with custom label", async () => {
    // Given a title column and a data block column using a custom label
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
      column<CardRow>({
        id: "beds-custom",
        header: "Beds",
        data: ({ beds }) => ({
          content: beds,
          value: beds,
          cardSlot: cardDataBlockSlot({ label: "Bedrooms", value: beds }),
        }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then the custom label is used instead of the column header
    expect(r.tableCard_bedrooms).toHaveTextContent("Bedrooms:3");
  });

  it("renders cardProgressSlot value", async () => {
    // Given a title column and a progress column
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
      column<CardRow>({
        id: "progress",
        header: "Bid Out",
        data: ({ bidOut }) => ({ content: bidOut, value: bidOut, cardSlot: cardProgressSlot(bidOut) }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then the progress percentage is displayed
    expect(r.tableCard_progress_value).toHaveTextContent("65%");
  });

  it("renders cardStatusSlot as Tag", async () => {
    // Given a title column and a status column
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
      column<CardRow>({
        id: "status",
        header: "Status",
        data: ({ status }) => ({
          content: status,
          value: status,
          cardSlot: cardStatusSlot({ text: status, type: "success" }),
        }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then the status Tag shows the text
    expect(r.tableCard_tag).toHaveTextContent("Active");
  });

  it("skips rows that produce no title", async () => {
    // Given columns with no title slot
    const columns = [
      column<CardRow>({
        id: "city",
        header: "City",
        data: ({ city }) => ({ content: city, value: city, cardSlot: cardEyebrowSlot(city) }),
      }),
      column<CardRow>({
        id: "beds",
        header: "Beds",
        data: ({ beds }) => ({
          content: beds,
          value: beds,
          cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }),
        }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    // Then no cards are rendered
    expect(r.queryAllByTestId("tableCard").length).equal(0);
  });

  it("skips columns that return GridCellContent without cardSlot", async () => {
    // Given a column that returns GridCellContent without a cardSlot
    const noSlotCol = column<CardRow>({
      id: "address-no-slot",
      header: "Address",
      data: ({ address }) => ({ content: <span>{address}</span>, value: address }),
    });
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={[noSlotCol]} rows={rows} />);
    // Then no card title is produced
    expect(r.query.tableCard).not.toBeInTheDocument();
  });

  it("makes the card's content a Link when the row's onClick is a URL", async () => {
    // Given a title column
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
    ];
    // And two rows that each link to their own detail page
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
        onClick: "/detail/1",
      },
      {
        kind: "data",
        id: "row2",
        data: { address: "456 Oak Ave", city: "Dallas", beds: "4", bidOut: 30, status: "Pending" },
        onClick: "/detail/2",
      },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />, withRouter());
    // Then each card's content is an anchor tag to its row's link
    const actions = r.getAllByTestId("tableCard_action");
    expect(actions.map((action) => action.tagName)).toEqual(["A", "A"]);
    expect(actions.map((action) => action.getAttribute("href"))).toEqual(["/detail/1", "/detail/2"]);
  });

  it("calls onClick handler when card is clicked", async () => {
    // Given a title column and an onClick handler
    const handler = vi.fn();
    const columns = [
      column<CardRow>({
        id: "address",
        header: "Address",
        data: ({ address }) => ({ content: address, value: address, cardSlot: cardTitleSlot(address) }),
      }),
    ];
    const rows: GridDataRow<CardRow>[] = [
      simpleHeader,
      {
        kind: "data",
        id: "row1",
        data: { address: "123 Main St", city: "Austin", beds: "3", bidOut: 65, status: "Active" },
        onClick: handler,
      },
    ];
    // When a card is clicked
    const r = await render(<GridTable as="card" columns={columns} rows={rows} />);
    click(r.tableCard_action);
    // Then the handler is called
    expect(handler).toHaveBeenCalled();
  });

  type CarouselData = { name: string };
  type CarouselRow = SimpleHeaderAndData<CarouselData>;

  const carouselColumns = [
    column<CarouselRow>({
      id: "name",
      header: "Name",
      data: ({ name }) => ({ content: name, value: name, cardSlot: cardTitleSlot(name) }),
    }),
    column<CarouselRow>({
      id: "brand",
      header: "Brand",
      data: () => ({ content: "Kohler", cardSlot: cardLeftEyebrowSlot("Kohler") }),
    }),
    column<CarouselRow>({
      id: "item",
      header: "Item",
      data: () => ({ content: "Shower Faucet", cardSlot: cardRightEyebrowSlot("Shower Faucet") }),
    }),
    column<CarouselRow>({
      id: "variants",
      header: "Variants",
      data: () => ({
        content: "2",
        value: "2",
        cardSlot: cardInteractiveFooterSlot({
          kind: "carousel",
          title: "2 Colors",
          thumbnails: [
            { id: "mv:1", imgUrl: "chrome.png", label: "Chrome", to: "/mv/1" },
            { id: "mv:2", imgUrl: "black.png", label: "Black", to: "/mv/2" },
          ],
        }),
      }),
    }),
  ];

  const carouselRows: GridDataRow<CarouselRow>[] = [
    simpleHeader,
    { kind: "data", id: "row1", data: { name: "Showerhead" }, imgSrc: "hero.png" },
  ];

  it("renders an interactiveFooter carousel as thumbnail links", async () => {
    // Given title + carousel columns
    // When rendered as card
    const r = await render(<GridTable as="card" columns={carouselColumns} rows={carouselRows} />, withRouter());
    // Then listing-level content stays put and thumbnails are links
    expect(r.tableCard_title).toHaveTextContent("Showerhead");
    expect(r.tableCard_image).toHaveAttribute("src", "hero.png");
    expect(r.tableCard_leftEyebrow).toHaveTextContent("Kohler");
    expect(r.tableCard_rightEyebrow).toHaveTextContent("Shower Faucet");
    expect(r.tableCard_carouselTitle).toHaveTextContent("2 Colors");
    expect(r.tableCard_carousel_item_0).toHaveAttribute("href", "/mv/1");
    expect(r.tableCard_carousel_item_1).toHaveAttribute("href", "/mv/2");
    // And the card is not wrapped in a full-card link
    expect(r.tableCard.parentElement?.tagName).not.toBe("A");
  });

  it("stretches the row link across the whole carousel card instead of wrapping it", async () => {
    // Given a carousel card with a link
    const rows: GridDataRow<CarouselRow>[] = [
      simpleHeader,
      { kind: "data", id: "row1", data: { name: "Showerhead" }, imgSrc: "hero.png", onClick: "/detail/1" },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={carouselColumns} rows={rows} />, withRouter());
    // Then the card is not wrapped in an anchor (that would nest the thumbnail links)
    expect(r.tableCard.parentElement?.tagName).not.toBe("A");
    // And instead a card-level link covers everything but the thumbnails
    expect(r.tableCard_action).toHaveAttribute("href", "/detail/1");
    expect(r.tableCard_action).not.toContainElement(r.tableCard_carousel_item_0);
    expect(r.tableCard_carousel_item_0).toHaveAttribute("href", "/mv/1");
  });

  it("carries a row's aiMode through to its card", async () => {
    // Given one plain row and one the AI touched
    const rows: GridDataRow<CarouselRow>[] = [
      simpleHeader,
      { kind: "data", id: "row1", data: { name: "Showerhead" }, imgSrc: "hero.png" },
      { kind: "data", id: "row2", data: { name: "Faucet" }, imgSrc: "hero.png", aiMode: true },
    ];
    // When rendered as cards
    const r = await render(<GridTable as="card" columns={carouselColumns} rows={rows} />, withRouter());
    // Then only the flagged row's card is painted, i.e. the row-level flag reaches the card
    const cards = r.getAllByTestId("tableCard");
    expect(cards[1]).toHaveStyle({ borderWidth: "2px", backgroundColor: maybeCssVar(Tokens.AiFieldBg) });
    expect(cards[0]).toHaveStyle({ borderWidth: "1px", backgroundColor: maybeCssVar(Tokens.SurfaceRaised) });
  });

  it("calls onClick from a carousel card's stretched button", async () => {
    // Given a carousel card with an onClick handler
    const handler = vi.fn();
    const rows: GridDataRow<CarouselRow>[] = [
      simpleHeader,
      { kind: "data", id: "row1", data: { name: "Showerhead" }, imgSrc: "hero.png", onClick: handler },
    ];
    // When rendered as card
    const r = await render(<GridTable as="card" columns={carouselColumns} rows={rows} />, withRouter());
    // Then the row action is a keyboard-reachable button
    expect(r.tableCard_action.tagName).toBe("BUTTON");
    // And clicking it calls the handler
    click(r.tableCard_action);
    expect(handler).toHaveBeenCalled();
  });
});
