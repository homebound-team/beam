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
  afterEach(() => vi.restoreAllMocks());

  it("formats a JS Date by its local calendar day", () => {
    // When building a cell from a Date late in the local day
    const content = dateCell(new Date(2020, 0, 2, 23, 30));
    // Then it shows that day, not the UTC one
    expect(content.content).toBe("01/02/20");
  });

  it("formats a ZonedDateTime by the calendar day in the browser's time zone", () => {
    // Given a viewer in Los Angeles
    vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue("America/Los_Angeles");
    // And a UTC timestamp that's already Jan 3 in UTC but still 6pm Jan 2 in Los Angeles
    const zoned = Temporal.ZonedDateTime.from("2020-01-03T02:00[UTC]");
    // When building a cell from it
    const content = dateCell(zoned);
    // Then it shows the viewer's day, not the UTC one
    expect(content.content).toBe("01/02/20");
    // And it sorts on the ZonedDateTime itself
    expect(content.sortValue).toBe(zoned);
  });

  it("formats a ZonedDateTime from another zone in the browser's time zone", () => {
    // Given a viewer in UTC
    vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue("UTC");
    // And an instant that's 11:30pm Jan 2 in New York, i.e. Jan 3 in UTC
    const zoned = Temporal.ZonedDateTime.from("2020-01-02T23:30[America/New_York]");
    // When building a cell from it
    // Then it shows the viewer's day, not the value's own zone's day
    expect(dateCell(zoned).content).toBe("01/03/20");
  });

  it("formats a ZonedDateTime in the given time zone", () => {
    // Given a viewer in UTC
    vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue("UTC");
    // And a timestamp that's Jan 3 in UTC but 6pm Jan 2 in Los Angeles
    const zoned = Temporal.ZonedDateTime.from("2020-01-03T02:00[UTC]");
    // When building a cell for Los Angeles
    const content = dateCell(zoned, { timeZone: "America/Los_Angeles" });
    // Then it shows the Los Angeles day, not the viewer's
    expect(content.content).toBe("01/02/20");
  });

  it("formats a JS Date in the given time zone", () => {
    // Given a Date that's Jan 3 in UTC but 6pm Jan 2 in Los Angeles
    const date = new Date("2020-01-03T02:00:00Z");
    // When building cells for each zone
    // Then each shows its own day
    expect(dateCell(date, { timeZone: "America/Los_Angeles" }).content).toBe("01/02/20");
    expect(dateCell(date, { timeZone: "UTC" }).content).toBe("01/03/20");
  });

  it("ignores the time zone for a PlainDate", () => {
    // When building a cell from a PlainDate with a time zone
    const content = dateCell(jan2, { timeZone: "Pacific/Kiritimati" });
    // Then it shows the PlainDate's own day
    expect(content.content).toBe("01/02/20");
  });

  it("doesn't put the time zone on the cell", () => {
    // When building date cells with a time zone
    const content = dateCell(jan2, { timeZone: "UTC" });
    const empty = dateCell(null, { timeZone: "UTC" });
    // Then neither cell carries it
    expect(content).not.toHaveProperty("timeZone");
    expect(empty).toEqual({ content: "" });
  });

  it("formats in the expected standard format", () => {
    // When building a cell from a PlainDate
    // Then it shows the same format as DateField
    expect(dateCell(jan2).content).toBe("01/02/20");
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
    const fromNull = dateCell(null);
    const fromUndefined = dateCell(undefined);
    const fromInvalid = dateCell(new Date("not a date"));
    // Then none has content, or a value to filter or sort on
    expect(fromNull).toEqual({ content: "" });
    expect(fromUndefined).toEqual({ content: "" });
    expect(fromInvalid).toEqual({ content: "" });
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
