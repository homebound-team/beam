import { within } from "@testing-library/react";
import { numberCell, percentCell, priceCell } from "src/components/Table/components/cells/numberCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Palette } from "src/Css";
import type { Maybe } from "src/types";
import { cell, render } from "src/utils/rtl";

type Data = { count: Maybe<number> };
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

  it("passes common options through", () => {
    // When building a cell with common options
    const content = numberCell(5, { tooltip: "Five", sticky: "left", aiMode: true });
    // Then they land on the cell
    expect(content).toMatchObject({ tooltip: "Five", sticky: "left", aiMode: true });
  });

  it("shows a plus on positive numbers with displayDirection, but no sign on zero", () => {
    // When building signed number cells
    // Then positives get a plus, zero gets no sign, and negatives keep theirs
    expect(numberCell(1234, { displayDirection: true }).value).toBe("+1,234");
    expect(numberCell(0, { displayDirection: true }).value).toBe("0");
    expect(numberCell(-5, { displayDirection: true }).value).toBe("-5");
    // And the sort value is still the raw number
    expect(numberCell(1234, { displayDirection: true }).sortValue).toBe(1234);
  });
});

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

  it("shows the delta as an unsigned price after the value, and is right-aligned", async () => {
    // Given price columns with an increase and a decrease
    const columns: GridColumn<Row>[] = [
      {
        header: "Up",
        data: ({ count }) => priceCell(count, { delta: { change: 1200, increaseIsGood: true } }),
      },
      {
        header: "Down",
        data: ({ count }) => priceCell(count, { delta: { change: -50, increaseIsGood: false } }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the delta is formatted as an unsigned price
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$1,234\.56\$12\.00 increase$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^\$1,234\.56\$0\.50 decrease$/);
    // And the cell is right-aligned
    expect(cell(r, 1, 0)).toHaveStyle({ justifyContent: "flex-end", textAlign: "right" });
    // And a delta that wraps below the price stays on the right
    expect(cell(r, 1, 0).firstElementChild).toHaveStyle({ justifyContent: "flex-end" });
  });

  it("shows the change as an unsigned amount and an arrow, colored by increaseIsGood", async () => {
    // Given an increase that's good, an increase that's bad, and a decrease where increases are good
    const columns: GridColumn<Row>[] = [
      { header: "Good", data: () => priceCell(1000, { delta: { change: 200, increaseIsGood: true } }) },
      { header: "Bad", data: () => priceCell(1000, { delta: { change: 200, increaseIsGood: false } }) },
      { header: "Down", data: () => priceCell(1000, { delta: { change: -350, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then each shows the price and the unsigned change
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$10\.00\$2\.00 increase$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^\$10\.00\$2\.00 increase$/);
    expect(cell(r, 1, 2)).toHaveTextContent(/^\$10\.00\$3\.50 decrease$/);
    // And an arrow pointing the way of the change
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowUp]")).not.toBeNull();
    expect(cell(r, 1, 2).querySelector("[data-icon=arrowDown]")).not.toBeNull();
    // And the direction spelled out for screen readers only, since the arrow is aria-hidden
    expect(within(cell(r, 1, 0)).getByText("increase")).toHaveStyle({ position: "absolute", opacity: "0" });
    expect(within(cell(r, 1, 2)).getByText("decrease")).toHaveStyle({ position: "absolute", opacity: "0" });
    // And green for good, red for bad
    const deltaOf = (col: number) => cell(r, 1, col).querySelector("svg")!.parentElement!;
    expect(deltaOf(0)).toHaveStyle({ color: Palette.Green700 });
    expect(deltaOf(1)).toHaveStyle({ color: Palette.Red600 });
    expect(deltaOf(2)).toHaveStyle({ color: Palette.Red600 });
  });

  it("hides the delta when nothing changed, the change is missing, or the price is empty", async () => {
    // Given a zero change, a missing change, and an empty price with a change
    const columns: GridColumn<Row>[] = [
      { header: "Unchanged", data: () => priceCell(1000, { delta: { change: 0, increaseIsGood: true } }) },
      { header: "No change", data: () => priceCell(1000, { delta: { change: null, increaseIsGood: true } }) },
      { header: "Empty", data: () => priceCell(null, { delta: { change: 500, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then none shows a delta
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$10\.00$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^\$10\.00$/);
    expect(cell(r, 1, 2)).toHaveTextContent(/^-$/);
    expect(cell(r, 1, 0).querySelector("svg")).toBeNull();
    expect(cell(r, 1, 1).querySelector("svg")).toBeNull();
    expect(cell(r, 1, 2).querySelector("svg")).toBeNull();
  });

  it("shows the delta on a zero price", async () => {
    // Given a price that dropped to $0
    const columns: GridColumn<Row>[] = [
      { header: "To zero", data: () => priceCell(0, { delta: { change: -500, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then it shows the change
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$0\.00\$5\.00 decrease$/);
  });

  it("never sorts on the delta", () => {
    // When building a price cell with a delta
    const content = priceCell(1000, { delta: { change: 800, increaseIsGood: true } });
    // Then the value and sort value are the price alone
    expect(content.value).toBe("$10.00");
    expect(content.sortValue).toBe(1000);
  });

  it("is right-aligned without a delta", () => {
    // When building a plain price cell
    // Then it carries its own right alignment, so the column doesn't need numericColumn
    expect(priceCell(100).alignment).toBe("right");
    expect(priceCell(null).alignment).toBe("right");
  });

  it("shows a percent delta", async () => {
    // Given a price with an 8% increase
    const columns: GridColumn<Row>[] = [
      {
        header: "Change",
        data: () => priceCell(4000_00, { delta: { change: 8, percentChange: true, increaseIsGood: false } }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the change shows as a percent, with an up arrow, in red since increases are bad
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$4,000\.008% increase$/);
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowUp]")).not.toBeNull();
    expect(cell(r, 1, 0).querySelector("svg")!.parentElement).toHaveStyle({ color: Palette.Red600 });
  });

  it("shows a percent delta with decimal places", async () => {
    // Given a price with a 0.3% increase, shown to one decimal place
    const columns: GridColumn<Row>[] = [
      {
        header: "Change",
        data: () =>
          priceCell(4000_00, {
            delta: { change: 0.3, percentChange: true, numFractionDigits: 1, increaseIsGood: true },
          }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the change keeps its decimal
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$4,000\.000\.3% increase$/);
  });

  it("shows a percent change that rounds to zero as less than the smallest step", async () => {
    // Given 0.3% and -0.4% changes shown as whole percents, and a 0.04% change shown to one decimal place
    const columns: GridColumn<Row>[] = [
      {
        header: "Up",
        data: () => priceCell(1000, { delta: { change: 0.3, percentChange: true, increaseIsGood: true } }),
      },
      {
        header: "Down",
        data: () => priceCell(1000, { delta: { change: -0.4, percentChange: true, increaseIsGood: true } }),
      },
      {
        header: "Decimal",
        data: () =>
          priceCell(1000, {
            delta: { change: 0.04, percentChange: true, numFractionDigits: 1, increaseIsGood: true },
          }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the whole percents show as under 1%, keeping their direction
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$10\.00<less than 1% increase$/);
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowUp]")).not.toBeNull();
    expect(cell(r, 1, 1)).toHaveTextContent(/^\$10\.00<less than 1% decrease$/);
    expect(cell(r, 1, 1).querySelector("[data-icon=arrowDown]")).not.toBeNull();
    // And the decimal one shows as under its smallest step
    expect(cell(r, 1, 2)).toHaveTextContent(/^\$10\.00<less than 0\.1% increase$/);
    // And screen readers hear "less than" rather than the "<"
    expect(r.getAllByText("less than")).toHaveLength(3);
    expect(cell(r, 1, 0).querySelector("[aria-hidden]")).toHaveTextContent(/^<$/);
  });

  it("shows a price change that rounds to zero as less than a cent", async () => {
    // Given a fraction of a cent
    const columns: GridColumn<Row>[] = [
      { header: "Price", data: () => priceCell(1000, { delta: { change: -0.4, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then it shows as under a cent, rather than "$0.00" with an arrow
    expect(cell(r, 1, 0)).toHaveTextContent(/^\$10\.00<less than \$0\.01 decrease$/);
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowDown]")).not.toBeNull();
  });

  it("shows a signed change as the value with displayDirection", async () => {
    // Given the Average Change design: a signed price change with a percent delta
    const columns: GridColumn<Row>[] = [
      {
        header: "Avg change",
        data: () =>
          priceCell(4000_00, {
            displayDirection: true,
            delta: { change: 8, percentChange: true, increaseIsGood: false },
          }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the value has a plus, and the delta follows it
    expect(cell(r, 1, 0)).toHaveTextContent(/^\+\$4,000\.008% increase$/);
    // And zero and negative prices get no plus
    expect(priceCell(0, { displayDirection: true }).value).toBe("$0.00");
    expect(priceCell(-20000, { displayDirection: true }).value).toBe("-$200.00");
    // And filtering and CSV use the signed text, while sorting uses the cents
    const content = priceCell(4000_00, { displayDirection: true });
    expect(content.value).toBe("+$4,000.00");
    expect(content.sortValue).toBe(4000_00);
  });
});

// percentCell shares priceCell's delta behavior, so these only cover its own formatting.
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

  it("shows the delta as an unsigned percent", async () => {
    // Given a percent column with a decrease
    const columns: GridColumn<Row>[] = [
      { header: "Markup", data: () => percentCell(25, { delta: { change: -5, increaseIsGood: true } }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the delta is formatted as an unsigned percent
    expect(cell(r, 1, 0)).toHaveTextContent(/^25%5% decrease$/);
    expect(cell(r, 1, 0).querySelector("[data-icon=arrowDown]")).not.toBeNull();
  });

  it("formats decimal places like NumberField numFractionDigits", () => {
    // When building percent cells with one decimal place
    // Then each shows exactly one decimal, rounding any more
    expect(percentCell(12.5, { numFractionDigits: 1 }).value).toBe("12.5%");
    expect(percentCell(8, { numFractionDigits: 1 }).value).toBe("8.0%");
    expect(percentCell(2.46, { numFractionDigits: 1 }).value).toBe("2.5%");
    // And the sort value is still the raw number
    expect(percentCell(2.46, { numFractionDigits: 1 }).sortValue).toBe(2.46);
  });

  it("shows the delta with the cell's decimal places", async () => {
    // Given a percent column with one decimal place and a 0.3 point increase
    const columns: GridColumn<Row>[] = [
      {
        header: "Margin",
        data: () => percentCell(12.5, { numFractionDigits: 1, delta: { change: 0.3, increaseIsGood: true } }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then the delta keeps the decimal too
    expect(cell(r, 1, 0)).toHaveTextContent(/^12\.5%0\.3% increase$/);
  });

  it("shows a percent delta that rounds to zero as less than the smallest step", async () => {
    // Given a whole-percent column with a 0.3 point increase, and one with a decimal place and a 0.04 point increase
    const columns: GridColumn<Row>[] = [
      { header: "Whole", data: () => percentCell(25, { delta: { change: 0.3, increaseIsGood: true } }) },
      {
        header: "Decimal",
        data: () => percentCell(12.5, { numFractionDigits: 1, delta: { change: 0.04, increaseIsGood: true } }),
      },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={amountRows} />);
    // Then each shows as under its smallest step, in the cell's own units
    expect(cell(r, 1, 0)).toHaveTextContent(/^25%<less than 1% increase$/);
    expect(cell(r, 1, 1)).toHaveTextContent(/^12\.5%<less than 0\.1% increase$/);
  });

  it("shows a plus on positive percents with displayDirection", () => {
    // When building signed percent cells
    // Then a positive percent gets a plus, and zero doesn't
    expect(percentCell(3, { displayDirection: true }).value).toBe("+3%");
    expect(percentCell(0, { displayDirection: true }).value).toBe("0%");
  });
});
