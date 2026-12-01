import { progressCell } from "src/components/Table/components/cells/progressCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css, Palette } from "src/Css";
import { cell, render } from "src/utils/rtl";

describe("progressCell", () => {
  it("renders a progress bar with its % label", async () => {
    // Given a row at 40%
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { progress: 40 } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows the bar filled to 40%
    expect(r.progressBar_value).toHaveTextContent("40%");
    expect(r.progressBar_fill).toHaveStyle({ width: "40%" });
  });

  it("uses the number as the cell's value", () => {
    // When building a progress cell
    const content = progressCell(40);
    // Then the number drives sorting, filtering and CSV
    expect(content.value).toBe(40);
  });

  it("shows the table's empty cell when there's no progress", async () => {
    // Given a row with no progress
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { progress: null } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows "-" and no bar
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(r.query.progressBar).toBeNull();
  });

  it("has no value or card slot for null and undefined", () => {
    // When building progress cells with no progress
    const fromNull = progressCell(null);
    const fromUndefined = progressCell(undefined);
    // Then neither has a value to sort on or a card slot
    expect(fromNull.value).toBeUndefined();
    expect(fromNull.cardSlot).toBeUndefined();
    expect(fromUndefined.value).toBeUndefined();
    expect(fromUndefined.cardSlot).toBeUndefined();
  });

  it("still renders a 0% value", async () => {
    // Given a row at 0%, which is falsy but not empty
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { progress: 0 } }];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the bar shows 0% rather than the empty cell
    expect(r.progressBar_value).toHaveTextContent("0%");
  });

  it("sets the card's progress slot to the same value", () => {
    // When building a progress cell
    const content = progressCell(40);
    // Then the card shows the same progress
    expect(content.cardSlot).toEqual({ kind: "progress", value: 40 });
  });

  it("forwards aiMode to the progress bar", async () => {
    // Given a progress cell in AI mode
    const aiColumns: GridColumn<Row>[] = [
      { header: "Progress", data: ({ progress }) => progressCell(progress, { aiMode: true }) },
    ];
    const rows: GridDataRow<Row>[] = [simpleHeader, { kind: "data", id: "1", data: { progress: 40 } }];
    // When rendered
    const r = await render(<GridTable columns={aiColumns} rows={rows} />);
    // Then the bar's track gets the AI color
    expect(r.progressBar_track).toHaveStyle({ backgroundColor: Palette.Purple200 });
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { aiMode: true, sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building a progress cell with them
    const content = progressCell(40, opts);
    // Then the cell keeps them
    expect(content).toMatchObject(opts);
  });
});

type Data = { progress: number | null };
type Row = SimpleHeaderAndData<Data>;

const columns: GridColumn<Row>[] = [{ header: "Progress", data: ({ progress }) => progressCell(progress) }];
