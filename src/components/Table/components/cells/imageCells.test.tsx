import { fireEvent } from "@testing-library/react";
import {
  avatarCell,
  type AvatarCellAvatar,
  lockupCell,
  type LockupCellLockup,
} from "src/components/Table/components/cells/imageCells";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import { cell, render } from "src/utils/rtl";
import { zeroTo } from "src/utils/sb";

describe("avatarCell", () => {
  it("renders one avatar followed by the person's name", async () => {
    // Given a row with one person
    const rows = rowsWith({ name: "Brandon Dow", src: "/brandon.png" });
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows their avatar and name
    expect(r.queryAllByTestId("avatar")).toHaveLength(1);
    expect(r.avatar).toHaveAttribute("src", "/brandon.png");
    expect(cell(r, 1, 0)).toHaveTextContent(/^Brandon Dow$/);
  });

  it("renders a one-item array as a single avatar with a name", async () => {
    // Given a row with a list of just one person
    const rows = rowsWith([{ name: "Brandon Dow" }]);
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows their initials and name, not a group
    expect(cell(r, 1, 0)).toHaveTextContent(/^BDBrandon Dow$/);
  });

  it("puts subText under the name, beside the avatar", async () => {
    // Given a column with subText for one person
    const columns: GridColumn<Row>[] = [
      { header: "People", data: ({ avatars }) => avatarCell(avatars, { subText: "Project manager" }) },
    ];
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rowsWith({ name: "Brandon Dow" })} />);
    // Then the subText shows once, in the same column as the name rather than under the avatar
    expect(cell(r, 1, 0)).toHaveTextContent(/^BDBrandon DowProject manager$/);
    expect(r.getByText("Project manager").parentElement).toBe(r.getByText("Brandon Dow").parentElement);
  });

  it("renders a group of avatars for several people", async () => {
    // Given a row with three people
    const rows = rowsWith([{ name: "Brandon Dow" }, { name: "Stephen Haberman" }, { name: "Allen Patterson" }]);
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows an avatar for each, and no names next to them
    expect(r.queryAllByTestId("avatar")).toHaveLength(3);
    expect(cell(r, 1, 0)).toHaveTextContent(/^BDSHAP$/);
  });

  it("uses the joined names as the cell's value", () => {
    // When building avatar cells for one and several people
    const one = avatarCell({ name: "Brandon Dow" });
    const several = avatarCell([{ name: "Brandon Dow" }, { name: "Stephen Haberman" }]);
    // Then the names drive sorting, filtering and CSV
    expect(one.value).toBe("Brandon Dow");
    expect(several.value).toBe("Brandon Dow, Stephen Haberman");
  });

  it("shows the table's empty cell when there's nobody", async () => {
    // Given a row with an empty list
    const rows = rowsWith([]);
    // When rendered
    const r = await render(<GridTable columns={columns} rows={rows} />);
    // Then the cell shows "-" and no avatar
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(r.query.avatar).toBeNull();
  });

  it("has no value for null, undefined and an empty list", () => {
    // When building avatar cells with nobody
    const cells = [avatarCell(null), avatarCell(undefined), avatarCell([])];
    // Then none has a value to sort on
    cells.forEach((c) => expect(c.value).toBeUndefined());
  });

  it("stays in the row's link unless the group has a '+ N more' button", () => {
    // When building avatar cells for 8 and 9 people
    const eight = avatarCell(people(8));
    const nine = avatarCell(people(9));
    // Then only the one with the "+ N more" button leaves the row's link
    expect(eight.wrapAction).toBeUndefined();
    expect(nine.wrapAction).toBe(false);
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { aiMode: true, sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building an avatar cell with them
    const content = avatarCell({ name: "Brandon Dow" }, opts);
    // Then the cell keeps them
    expect(content).toMatchObject(opts);
  });
});

describe("lockupCell", () => {
  it("puts subText under the title, beside the photo", async () => {
    // Given a row with a photo, title and subText
    const rows = lockupRowsWith({ imgSrc: "/kendall.png", title: "The Kendall" }, "Single Family");
    // When rendered
    const r = await render(<GridTable columns={lockupColumns} rows={rows} />);
    // Then the cell shows the photo, and the subText once, in the same column as the title
    expect(cell(r, 1, 0).querySelector("img")).toHaveAttribute("src", "/kendall.png");
    expect(cell(r, 1, 0)).toHaveTextContent(/^The KendallSingle Family$/);
    expect(r.getByText("Single Family").parentElement).toBe(r.getByText("The Kendall").parentElement);
  });

  it("renders just the title when there's no subText", async () => {
    // Given a row with no subText
    const rows = lockupRowsWith({ imgSrc: "/kendall.png", title: "The Kendall" });
    // When rendered
    const r = await render(<GridTable columns={lockupColumns} rows={rows} />);
    // Then the cell shows only the title
    expect(cell(r, 1, 0)).toHaveTextContent(/^The Kendall$/);
  });

  it("shows a placeholder when there's no image", async () => {
    // Given a row with no image
    const rows = lockupRowsWith({ title: "The Kendall" });
    // When rendered
    const r = await render(<GridTable columns={lockupColumns} rows={rows} />);
    // Then the cell shows the placeholder instead of a photo
    expect(cell(r, 1, 0).querySelector("[data-icon=image]")).toBeInTheDocument();
    expect(cell(r, 1, 0).querySelector("img")).toBeNull();
  });

  it("shows a placeholder when the image fails to load", async () => {
    // Given a row whose image is broken
    const rows = lockupRowsWith({ imgSrc: "/missing.png", title: "The Kendall" });
    const r = await render(<GridTable columns={lockupColumns} rows={rows} />);
    // When the image fails to load
    fireEvent.error(cell(r, 1, 0).querySelector("img")!);
    // Then the cell swaps it for the placeholder
    expect(cell(r, 1, 0).querySelector("[data-icon=image]")).toBeInTheDocument();
    expect(cell(r, 1, 0).querySelector("img")).toBeNull();
  });

  it("uses the title as the cell's value", () => {
    // When building a lockup cell
    const content = lockupCell({ imgSrc: "/kendall.png", title: "The Kendall" });
    // Then the title drives sorting, filtering and CSV
    expect(content.value).toBe("The Kendall");
  });

  it("shows the table's empty cell when there's no lockup", async () => {
    // Given a row with no lockup
    const rows = lockupRowsWith(null);
    // When rendered
    const r = await render(<GridTable columns={lockupColumns} rows={rows} />);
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

type Data = { avatars: AvatarCellAvatar | AvatarCellAvatar[] | null };
type Row = SimpleHeaderAndData<Data>;

const columns: GridColumn<Row>[] = [{ header: "People", data: ({ avatars }) => avatarCell(avatars) }];

function rowsWith(avatars: Data["avatars"]): GridDataRow<Row>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { avatars } }];
}

function people(count: number): AvatarCellAvatar[] {
  return zeroTo(count).map((i) => ({ name: `Person ${i}` }));
}

type LockupData = { lockup: LockupCellLockup | null; subText?: string };
type LockupRow = SimpleHeaderAndData<LockupData>;

const lockupColumns: GridColumn<LockupRow>[] = [
  { header: "Plan", data: ({ lockup, subText }) => lockupCell(lockup, { subText }) },
];

function lockupRowsWith(lockup: LockupData["lockup"], subText?: string): GridDataRow<LockupRow>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { lockup, subText } }];
}
