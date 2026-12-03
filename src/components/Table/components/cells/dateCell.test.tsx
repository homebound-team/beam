import { dateCell } from "src/components/Table/components/cells/dateCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import type { PlainDate } from "src/types";
import { cell, render } from "src/utils/rtl";
import { jan2 } from "src/utils/testDates";
import { Temporal } from "temporal-polyfill";

describe("dateCell", () => {
  it("formats a PlainDate the same way as DateField", async () => {
    // Given a row with a date
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { date: jan2 } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows DateField's short format
    expect(cell(r, 1, 0)).toHaveTextContent(/^01\/02\/20$/);
  });

  it("formats a JS Date by its local calendar day", () => {
    // When building a cell from a Date late in the local day
    const content = dateCell(new Date(2020, 0, 2, 23, 30));
    // Then it shows that day, not the UTC one
    expect(content.content).toBe("01/02/20");
  });

  it("formats a ZonedDateTime by the calendar day in its own time zone", () => {
    // Given an instant that's Jan 2 in New York but already Jan 3 in UTC
    const zoned = Temporal.ZonedDateTime.from("2020-01-02T23:30[America/New_York]");
    // When building a cell from it
    const content = dateCell(zoned);
    // Then it shows New York's day, wherever the viewer is
    expect(content.content).toBe("01/02/20");
    // And it sorts on the ZonedDateTime itself
    expect(content.sortValue).toBe(zoned);
  });

  it("formats with the named styles", () => {
    // When building cells with each format
    // Then each shows its style
    expect(dateCell(jan2, { format: "short" }).content).toBe("01/02/20");
    expect(dateCell(jan2, { format: "medium" }).content).toBe("Jan 2, 2020");
    expect(dateCell(jan2, { format: "long" }).content).toBe("January 2, 2020");
  });

  it("uses the text as the value and the date as the sort value", () => {
    // When building a date cell
    const content = dateCell(jan2);
    // Then filtering and CSV use the text, and sorting uses the date
    expect(content.value).toBe("01/02/20");
    expect(content.sortValue).toBe(jan2);
  });

  it("sorts chronologically, not by the formatted text", async () => {
    // Given dates whose text sorts differently than the dates ("01/01/21" < "12/31/20" as strings)
    const sortable: GridColumn<Row>[] = [{ id: "date", header: "Date", data: ({ date }) => dateCell(date) }];
    const rows: GridDataRow<Row>[] = [
      simpleHeader,
      { kind: "data", id: "1", data: { date: Temporal.PlainDate.from("2021-01-01") } },
      { kind: "data", id: "2", data: { date: Temporal.PlainDate.from("2020-12-31") } },
    ];
    // When sorted ascending
    const r = await render(
      <GridTable columns={sortable} rows={rows} sorting={{ on: "client", initial: ["date", "ASC"] }} />,
    );
    // Then the earlier date comes first
    expect(cell(r, 1, 0)).toHaveTextContent("12/31/20");
    expect(cell(r, 2, 0)).toHaveTextContent("01/01/21");
  });

  it("shows the table's empty cell when there's no date", async () => {
    // Given a row with no date
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { date: null } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows "-"
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
  });

  it("has no value for null, undefined or an invalid Date", () => {
    // When building date cells with no usable date
    const cells = [dateCell(null), dateCell(undefined), dateCell(new Date("not a date"))];
    // Then none has a value to filter or sort on
    for (const c of cells) {
      expect(c.content).toBe("");
      expect(c.value).toBeUndefined();
      expect(c.sortValue).toBeUndefined();
    }
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { aiMode: true, sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building a date cell with them
    const content = dateCell(jan2, opts);
    // Then the cell keeps them
    expect(content).toMatchObject(opts);
  });
});

type Data = { date: PlainDate | null };
type Row = SimpleHeaderAndData<Data>;

const columns: GridColumn<Row>[] = [{ header: "Date", data: ({ date }) => dateCell(date) }];
