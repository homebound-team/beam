import { fireEvent } from "@testing-library/react";
import { lockupCell, type LockupCellLockup } from "src/components/Table/components/cells/lockupCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import { cell, render } from "src/utils/rtl";

describe("lockupCell", () => {
  it("renders the photo beside the title and description", async () => {
    // Given a row with a photo, title and description
    const rows = rowsWith({ imgSrc: "/kendall.png", title: "The Kendall", description: "Single Family" });
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows the photo and both lines of text
    expect(cell(r, 1, 0).querySelector("img")).toHaveAttribute("src", "/kendall.png");
    expect(cell(r, 1, 0)).toHaveTextContent(/^The KendallSingle Family$/);
  });

  it("renders just the title when there's no description", async () => {
    // Given a row with no description
    const rows = rowsWith({ imgSrc: "/kendall.png", title: "The Kendall" });
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows only the title
    expect(cell(r, 1, 0)).toHaveTextContent(/^The Kendall$/);
  });

  it("shows a placeholder when there's no image", async () => {
    // Given a row with no image
    const rows = rowsWith({ title: "The Kendall" });
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows the placeholder instead of a photo
    expect(cell(r, 1, 0).querySelector("[data-icon=image]")).toBeInTheDocument();
    expect(cell(r, 1, 0).querySelector("img")).toBeNull();
  });

  it("shows a placeholder when the image fails to load", async () => {
    // Given a row whose image is broken
    const rows = rowsWith({ imgSrc: "/missing.png", title: "The Kendall" });
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // When the image fails to load
    fireEvent.error(cell(r, 1, 0).querySelector("img")!);
    // Then the cell swaps it for the placeholder
    expect(cell(r, 1, 0).querySelector("[data-icon=image]")).toBeInTheDocument();
    expect(cell(r, 1, 0).querySelector("img")).toBeNull();
  });

  it("uses the title as the cell's value", () => {
    // When building a lockup cell
    const content = lockupCell({ imgSrc: "/kendall.png", title: "The Kendall", description: "Single Family" });
    // Then the title drives sorting, filtering and CSV
    expect(content.value).toBe("The Kendall");
  });

  it("shows the table's empty cell when there's no lockup", async () => {
    // Given a row with no lockup
    const rows = rowsWith(null);
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows "-", no photo, and has no value to sort on
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(cell(r, 1, 0).querySelector("img")).toBeNull();
    expect(lockupCell(undefined).value).toBeUndefined();
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { aiMode: true, sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building a lockup cell with them
    const content = lockupCell({ imgSrc: "/kendall.png", title: "The Kendall" }, opts);
    // Then the cell keeps them
    expect(content).toMatchObject(opts);
  });
});

type Data = { lockup: LockupCellLockup | null };
type Row = SimpleHeaderAndData<Data>;

const columns: GridColumn<Row>[] = [{ header: "Plan", data: ({ lockup }) => lockupCell(lockup) }];

function rowsWith(lockup: Data["lockup"]): GridDataRow<Row>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { lockup } }];
}
