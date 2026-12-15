import {
  fitTagCount,
  tagsCell,
  type TagsCellSingleTag,
  type TagsCellTag,
} from "src/components/Table/components/cells/tagsCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import { getTableStyles } from "src/components/Table/TableStyles";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css, Palette } from "src/Css";
import { cell, click, render } from "src/utils/rtl";

describe("tagsCell", () => {
  it("keeps a single tag secondary, like the rest of the list", async () => {
    // Given a row with only one tag
    const r = await render(<GridTable columns={columns()} rows={rowsWith(["Kitchen"])} />);
    // Then it renders as a secondary (outlined, not uppercased) tag
    expect(r.tag).toHaveTextContent("Kitchen");
    expect(r.tag).toHaveStyle({ borderStyle: "solid" });
    expect(r.tag).not.toHaveStyle({ textTransform: "uppercase" });
  });

  it("outlines only the AI tags in purple", async () => {
    // Given a suggested AI tag next to a regular one
    const r = await render(
      <GridTable columns={columns()} rows={rowsWith([{ text: "Suggested", aiMode: true }, "Kitchen"])} />,
    );
    // Then only the AI tag gets the purple outline
    expect(r.tag_0).toHaveStyle({ borderColor: Palette.Purple600 });
    expect(r.tag_1).toHaveStyle({ borderColor: Palette.Gray300 });
  });

  it("shows a tag's own tooltip, e.g. a code's label", async () => {
    // Given a code tag with its label as the tooltip, next to a plain tag
    const r = await render(
      <GridTable columns={columns()} rows={rowsWith([{ text: "BTH-2", tooltip: "Primary bath" }, "Kitchen"])} />,
    );
    // Then only the code tag gets a tooltip, with the label
    expect(r.tag_tooltip).toHaveAttribute("title", "Primary bath");
    expect(r.tag_tooltip).toHaveTextContent("BTH-2");
    // And the value is still the tags' text
    expect(tagsCell([{ text: "BTH-2", tooltip: "Primary bath" }, "Kitchen"]).value).toBe("BTH-2, Kitchen");
  });

  it("wraps several secondary tags in flexible rows", async () => {
    // Given a row with three tags in a flexible table
    const r = await render(<GridTable columns={columns()} rows={rowsWith(threeTags)} />);
    // Then each renders as a secondary (outlined, not uppercased) tag
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tag_1).toHaveTextContent("Bath");
    expect(r.tag_2).toHaveTextContent("Garage");
    expect(r.tag_0).toHaveStyle({ borderStyle: "solid" });
    expect(r.tag_0).not.toHaveStyle({ textTransform: "uppercase" });
    // And they wrap onto more lines
    expect(r.tag_0.parentElement).toHaveStyle({ flexWrap: "wrap" });
  });

  it("collapses tags past 6 into a + N link", async () => {
    // Given 8 tags
    const r = await render(<GridTable columns={columns()} rows={rowsWith(roomTags(8))} />);
    // Then the first 6 show, and the rest collapse into "+ 2"
    expect(r.queryAllByTestId("tag")).toHaveLength(6);
    expect(r.tag_5).toHaveTextContent("Room 6");
    expect(r.getByText("+ 2")).toBeVisible();
  });

  it("opens the hidden tags from the + N link", async () => {
    // Given 8 tags, the last one AI
    const tags = [...roomTags(7), { text: "Suggested", aiMode: true }];
    const r = await render(<GridTable columns={columns()} rows={rowsWith(tags)} />);
    // When the "+ 2" link is clicked
    click(r.getByText("+ 2"));
    // Then the hidden tags show, the AI one still in purple
    expect(r.getByText("Room 7")).toBeVisible();
    expect(r.getByText("Suggested").parentElement).toHaveStyle({ borderColor: Palette.Purple600 });
  });

  it("does not show + N for 6 tags or fewer", async () => {
    // Given exactly 6 tags
    const r = await render(<GridTable columns={columns()} rows={rowsWith(roomTags(6))} />);
    // Then every tag shows, with no "+ N"
    expect(r.queryAllByTestId("tag")).toHaveLength(6);
    expect(r.queryByText(/^\+/)).toBeNull();
  });

  it("keeps the tags on one line in fixed rows", async () => {
    // Given a fixed-row table
    const style = getTableStyles({ rowHeight: "fixed" });
    // When rendered with several tags
    const r = await render(<GridTable style={style} columns={columns()} rows={rowsWith(threeTags)} />);
    // Then the tags don't wrap
    expect(r.tag_0.parentElement!.parentElement).toHaveStyle({ flexWrap: "nowrap" });
    // And the first tag can truncate despite the cell's `white-space: nowrap`
    expect(r.tag_0.parentElement).toHaveStyle({ minWidth: "0px", whiteSpace: "normal" });
    // And the rest keep their full width
    expect(r.tag_1.parentElement).toHaveStyle({ flexShrink: "0" });
  });

  describe("fitTagCount", () => {
    // Tags 50px wide, 8px apart, with a 20px "+ N"
    const fiftyPx = (count: number) => Array.from({ length: count }, () => 50);

    it("shows every tag when they all fit", () => {
      // Given 3 tags that need 166px, in 166px
      // Then all 3 show, with no room needed for "+ N"
      expect(fitTagCount(fiftyPx(3), 20, 8, 166)).toBe(3);
    });

    it("leaves room for + N when some don't fit", () => {
      // Given 4 tags in 166px, where 3 fit but not with "+ 1" after them
      // Then 2 show, followed by "+ 2"
      expect(fitTagCount(fiftyPx(4), 20, 8, 166)).toBe(2);
    });

    it("always shows the first tag, to truncate it", () => {
      // Given a first tag wider than the cell
      // Then it still shows
      expect(fitTagCount([500, 50], 20, 8, 100)).toBe(1);
    });

    it("shows at most 6 tags", () => {
      // Given 8 tags with plenty of room
      // Then 6 show, as in flexible rows
      expect(fitTagCount(fiftyPx(8), 20, 8, 10_000)).toBe(6);
    });

    it("shows nothing for no tags", () => {
      expect(fitTagCount([], 20, 8, 100)).toBe(0);
    });
  });

  it("shows the table's empty cell when there are no tags", async () => {
    // Given a row with no tags
    const r = await render(<GridTable columns={columns()} rows={rowsWith([])} />);
    // Then the cell shows "-"
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(r.query.tag).toBeNull();
  });

  it("uses every tag's text as the cell's value", () => {
    // When building a tags cell, one of them AI
    const content = tagsCell(["Kitchen", { text: "Bath", aiMode: true }, "Garage"]);
    // Then every tag's text drives sorting, filtering and CSV
    expect(content.value).toBe("Kitchen, Bath, Garage");
  });

  it("shows repeated tags once, keeping the first", async () => {
    // Given a list that repeats "Kitchen", the second time as AI
    const tags = ["Kitchen", "Bath", { text: "Kitchen", aiMode: true }, "Garage"];
    const r = await render(<GridTable columns={columns()} rows={rowsWith(tags)} />);
    // Then "Kitchen" shows once, as the first (non-AI) tag
    expect(r.queryAllByTestId("tag")).toHaveLength(3);
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tag_0).toHaveStyle({ borderColor: Palette.Gray300 });
    // And the value counts it once
    expect(tagsCell(tags).value).toBe("Kitchen, Bath, Garage");
  });

  it("has no value for an empty list", () => {
    // When building a tags cell with no tags
    const content = tagsCell([]);
    // Then there's nothing to sort or filter on
    expect(content.value).toBeUndefined();
  });

  it("leaves a cell that might show + N out of the row's link, so they don't nest", () => {
    // Then any list of more than one tag opts out of the row's link, since fixed rows may collapse it into "+ N"
    expect(tagsCell(roomTags(2)).wrapAction).toBe(false);
    // And a single tag, which never shows "+ N", keeps it
    expect(tagsCell(roomTags(1))).not.toHaveProperty("wrapAction");
    expect(tagsCell("Kitchen")).not.toHaveProperty("wrapAction");
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building a tags cell with them
    const content = tagsCell(threeTags, opts);
    // Then the cell keeps them
    expect(content).toMatchObject(opts);
  });

  describe("single tag", () => {
    it("is secondary by default", async () => {
      // Given a single tag passed on its own
      const r = await render(<GridTable columns={singleColumns} rows={singleRowWith("Kitchen")} />);
      // Then it renders as a secondary tag
      expect(r.tag).toHaveTextContent("Kitchen");
      expect(r.tag).toHaveStyle({ borderStyle: "solid", borderColor: Palette.Gray300 });
    });

    it("can be primary, with a type", async () => {
      // Given a primary info tag, e.g. a status
      const r = await render(
        <GridTable columns={singleColumns} rows={singleRowWith({ text: "Draft", variant: "primary", type: "info" })} />,
      );
      // Then it renders as a primary (filled, uppercased) tag in the type's color
      expect(r.tag).toHaveTextContent("Draft");
      expect(r.tag).toHaveStyle({ backgroundColor: Palette.Blue100, textTransform: "uppercase" });
    });

    it("can have a tooltip", async () => {
      // Given a primary status tag with a tooltip explaining it
      const tag = { text: "Blocked", variant: "primary", type: "error", tooltip: "Waiting on permits" } as const;
      const r = await render(<GridTable columns={singleColumns} rows={singleRowWith(tag)} />);
      // Then the tag shows the tooltip
      expect(r.tag_tooltip).toHaveAttribute("title", "Waiting on permits");
    });

    it("can be an AI secondary tag", async () => {
      // Given a single AI tag
      const r = await render(
        <GridTable columns={singleColumns} rows={singleRowWith({ text: "Suggested", aiMode: true })} />,
      );
      // Then it gets the purple outline
      expect(r.tag).toHaveStyle({ borderColor: Palette.Purple600 });
    });

    it("shows the table's empty cell for null, undefined and empty text", async () => {
      // Given rows with no tag
      const rows: GridDataRow<SingleRow>[] = [
        simpleHeader,
        { kind: "data", id: "1", data: { tag: null } },
        { kind: "data", id: "2", data: { tag: undefined } },
        { kind: "data", id: "3", data: { tag: "" } },
      ];
      // When rendered
      const r = await render(<GridTable columns={singleColumns} rows={rows} />);
      // Then each shows "-" with no value
      expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
      expect(cell(r, 2, 0)).toHaveTextContent(/^-$/);
      expect(cell(r, 3, 0)).toHaveTextContent(/^-$/);
      expect(tagsCell(null).value).toBeUndefined();
    });

    it("uses the tag's text as the cell's value", () => {
      // When building a primary single-tag cell
      const content = tagsCell({ text: "Draft", variant: "primary", type: "info" });
      // Then its text drives sorting, filtering and CSV
      expect(content.value).toBe("Draft");
    });
  });
});

type SingleRow = SimpleHeaderAndData<{ tag: TagsCellSingleTag | null | undefined }>;
const singleColumns: GridColumn<SingleRow>[] = [{ header: "Tag", data: ({ tag }) => tagsCell(tag) }];

function singleRowWith(tag: TagsCellSingleTag): GridDataRow<SingleRow>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { tag } }];
}

type Data = { tags: TagsCellTag[] };
type Row = SimpleHeaderAndData<Data>;

const threeTags = ["Kitchen", "Bath", "Garage"];

function columns(): GridColumn<Row>[] {
  return [{ header: "Tags", data: ({ tags }) => tagsCell(tags) }];
}

function roomTags(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `Room ${i + 1}`);
}

function rowsWith(tags: TagsCellTag[]): GridDataRow<Row>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { tags } }];
}
