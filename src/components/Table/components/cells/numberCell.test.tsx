import { numberCell, percentCell, priceCell } from "src/components/Table/components/cells/numberCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Palette } from "src/Css";
import { cell, render } from "src/utils/rtl";

type Data = { count: number | null | undefined };
type Row = SimpleHeaderAndData<Data>;

describe("numberCell", () => {
  it("formats the number like NumberField, and sorts on the raw number", () => {
    // When building a number cell
    const content = numberCell(1234567.891);
    // Then the value is the grouped text, for filtering and CSV
    expect(content.value).toBe("1,234,567.891");
    // And the sort value is the number
    expect(content.sortValue).toBe(1234567.891);
  });

  it("shows the table's empty cell for null, undefined and NaN", async () => {
    // Given a number column
    const columns: GridColumn<Row>[] = [{ header: "Count", data: ({ count }) => numberCell(count) }];
    // When rendered with empty values
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { count: null } },
      { kind: "data", id: "2", data: { count: undefined } },
      { kind: "data", id: "3", data: { count: NaN } },
    ];
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then each shows "-"
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(cell(r, 2, 0)).toHaveTextContent(/^-$/);
    expect(cell(r, 3, 0)).toHaveTextContent(/^-$/);
    // And has no value or sort value
    const empty = numberCell(null);
    expect(empty.value).toBeUndefined();
    expect(empty.sortValue).toBeUndefined();
  });

  it("is left-aligned", async () => {
    // Given a number column
    const columns: GridColumn<Row>[] = [{ header: "Count", data: ({ count }) => numberCell(count) }];
    // When rendered
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { count: 1 } }];
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell is left-aligned
    expect(cell(r, 1, 0)).toHaveStyle({ justifyContent: "flex-start", textAlign: "left" });
  });

  it("sorts numerically rather than by the formatted text", async () => {
    // Given numbers whose text would sort differently ("1,000" < "20" < "3")
    const columns: GridColumn<Row>[] = [{ id: "count", header: "Count", data: ({ count }) => numberCell(count) }];
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { count: 20 } },
      { kind: "data", id: "2", data: { count: 1000 } },
      { kind: "data", id: "3", data: { count: 3 } },
    ];
    // When sorted ascending
    const r = await render(
      <GridTable columns={columns} rows={rows} sorting={{ on: "client", initial: ["count", "ASC"] }} />,
    );
    // Then they're in numeric order
    expect(cell(r, 1, 0)).toHaveTextContent("3");
    expect(cell(r, 2, 0)).toHaveTextContent("20");
    expect(cell(r, 3, 0)).toHaveTextContent("1,000");
  });

  it("shows the change from the previous value as an arrow and signed amount, colored by increaseIsGood", async () => {
    // Given an increase that's good, an increase that's bad, and a decrease where increases are good
    const columns: GridColumn<Row>[] = [
      { header: "Good", data: ({ count }) => numberCell(count, { delta: { previousValue: 8, increaseIsGood: true } }) },
      { header: "Bad", data: ({ count }) => numberCell(count, { delta: { previousValue: 8, increaseIsGood: false } }) },
      {
        header: "Down",
        data: ({ count }) => numberCell(count, { delta: { previousValue: 13.5, increaseIsGood: true } }),
      },
    ];
    // When rendered
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { count: 10 } }];
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then each shows the number and the signed delta
    expect(cell(r, 1, 0)).toHaveTextContent(/^10\+2$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^10\+2$/);
    expect(cell(r, 1, 2)).toHaveTextContent(/^10-3.5$/);
    // And an arrow pointing the way of the change
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowUp]")).not.toBeNull();
    expect(cell(r, 1, 2).querySelector("[data-icon=arrowDown]")).not.toBeNull();
    // And green for good, red for bad
    const deltaOf = (col: number) => cell(r, 1, col).querySelector("svg")!.parentElement!;
    expect(deltaOf(0)).toHaveStyle({ color: Palette.Green700 });
    expect(deltaOf(1)).toHaveStyle({ color: Palette.Red600 });
    expect(deltaOf(2)).toHaveStyle({ color: Palette.Red600 });
  });

  it("hides the delta when nothing changed, or either value is missing", async () => {
    // Given an unchanged value, a missing previous value, and an empty value with a previous value
    const columns: GridColumn<Row>[] = [
      { header: "Unchanged", data: () => numberCell(10, { delta: { previousValue: 10, increaseIsGood: true } }) },
      { header: "No previous", data: () => numberCell(10, { delta: { previousValue: null, increaseIsGood: true } }) },
      { header: "Empty", data: () => numberCell(null, { delta: { previousValue: 5, increaseIsGood: true } }) },
    ];
    // When rendered
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { count: 10 } }];
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then none shows a delta
    expect(cell(r, 1, 0)).toHaveTextContent(/^10$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^10$/);
    expect(cell(r, 1, 2)).toHaveTextContent(/^-$/);
    expect(cell(r, 1, 0).querySelector("svg")).toBeNull();
    expect(cell(r, 1, 1).querySelector("svg")).toBeNull();
    expect(cell(r, 1, 2).querySelector("svg")).toBeNull();
  });

  it("shows the delta when either value is zero", async () => {
    // Given a value that dropped to 0, and a previous value of 0
    const columns: GridColumn<Row>[] = [
      { header: "To zero", data: () => numberCell(0, { delta: { previousValue: 5, increaseIsGood: true } }) },
      { header: "From zero", data: () => numberCell(5, { delta: { previousValue: 0, increaseIsGood: true } }) },
    ];
    // When rendered
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { count: 0 } }];
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then both show the change
    expect(cell(r, 1, 0)).toHaveTextContent(/^0-5$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^5\+5$/);
  });

  it("never sorts on the delta", () => {
    // When building a cell with a delta
    const content = numberCell(10, { delta: { previousValue: 2, increaseIsGood: true } });
    // Then the value and sort value are the number alone
    expect(content.value).toBe("10");
    expect(content.sortValue).toBe(10);
  });

  it("passes common options through", () => {
    // When building a cell with common options
    const content = numberCell(5, { tooltip: "Five", sticky: "left", aiMode: true });
    // Then they land on the cell
    expect(content).toMatchObject({ tooltip: "Five", sticky: "left", aiMode: true });
  });
});

// priceCell and percentCell share numberCell's empty state, delta colors/arrows and when the delta hides, tested above.
const amountRows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { count: 123456 } }];

describe("priceCell", () => {
  it("formats cents like NumberField type=cents, and sorts on the cents", () => {
    // When building a price cell from cents
    const content = priceCell(123456);
    // Then the value is the dollar text, for filtering and CSV
    expect(content.value).toBe("$1,234.56");
    // And the sort value is the raw cents
    expect(content.sortValue).toBe(123456);
  });

  it("formats zero and negative prices", () => {
    // When building zero and negative prices
    // Then zero is a value, not empty
    expect(priceCell(0).value).toBe("$0.00");
    // And negatives keep their sign
    expect(priceCell(-500).value).toBe("-$5.00");
  });

  it("shows the delta as a signed price, and is right-aligned", async () => {
    // Given price columns with an increase and a decrease
    const columns: GridColumn<Row>[] = [
      {
        header: "Up",
        data: ({ count }) => priceCell(count, { delta: { previousValue: 122256, increaseIsGood: true } }),
      },
      {
        header: "Down",
        data: ({ count }) => priceCell(count, { delta: { previousValue: 123506, increaseIsGood: false } }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the delta is formatted as a signed price
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$1,234\.56\+\$12\.00$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^\$1,234\.56-\$0\.50$/);
    // And the cell is right-aligned
    expect(cell(r, 1, 0)).toHaveStyle({ justifyContent: "flex-end", textAlign: "right" });
    // And a delta that wraps below the price stays on the right
    expect(cell(r, 1, 0).firstElementChild).toHaveStyle({ justifyContent: "flex-end" });
  });

  it("is right-aligned without a delta", () => {
    // When building a plain price cell
    // Then it carries its own right alignment, so the column doesn't need numericColumn
    expect(priceCell(100).alignment).toBe("right");
    expect(priceCell(null).alignment).toBe("right");
  });
});

describe("percentCell", () => {
  it("formats a whole percent like NumberField type=percent, and sorts on the number", () => {
    // When building a percent cell
    const content = percentCell(12);
    // Then the value is the percent text
    expect(content.value).toBe("12%");
    // And the sort value is the raw number
    expect(content.sortValue).toBe(12);
    // And it's right-aligned
    expect(content.alignment).toBe("right");
  });

  it("shows the delta as a signed percent", async () => {
    // Given a percent column with a decrease
    const columns: GridColumn<Row>[] = [
      { header: "Markup", data: () => percentCell(25, { delta: { previousValue: 30, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the delta is formatted as a signed percent
    expect(cell(r, 1, 0)).toHaveTextContent(/^25%-5%$/);
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowDown]")).not.toBeNull();
  });
});
