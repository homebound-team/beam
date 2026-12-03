import {
  tagsCell,
  type TagsCellOpts,
  type TagsCellSingleTag,
  type TagsCellTag,
} from "src/components/Table/components/cells/tagsCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import { getTableStyles } from "src/components/Table/TableStyles";
import type { GridColumn } from "src/components/Table/types";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css, Palette } from "src/Css";
import { cell, render } from "src/utils/rtl";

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

  it("outlines +N in purple when it hides an AI tag", async () => {
    // Given an AI tag past max
    const tags = ["Kitchen", "Bath", { text: "Suggested", aiMode: true }];
    const r = await render(<GridTable columns={columns({ max: 2 })} rows={rowsWith(tags)} />);
    // Then the "+N" is purple, so the hidden suggestion isn't lost
    expect(r.tagsCell_more).toHaveStyle({ borderColor: Palette.Purple600 });
  });

  it("keeps +N gray when it hides no AI tags", async () => {
    // Given only regular tags past max
    const r = await render(<GridTable columns={columns({ max: 2 })} rows={rowsWith(threeTags)} />);
    // Then the "+N" keeps the gray outline
    expect(r.tagsCell_more).toHaveStyle({ borderColor: Palette.Gray300 });
  });

  it("renders several tags as secondary tags that wrap in flexible rows", async () => {
    // Given a row with three tags in a flexible table
    const r = await render(<GridTable columns={columns()} rows={rowsWith(threeTags)} />);
    // Then each renders as a secondary (outlined, not uppercased) tag
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tag_1).toHaveTextContent("Bath");
    expect(r.tag_2).toHaveTextContent("Garage");
    expect(r.tag_0).toHaveStyle({ borderStyle: "solid" });
    expect(r.tag_0).not.toHaveStyle({ textTransform: "uppercase" });
    // And they wrap onto more lines
    expect(r.tagsCell).toHaveStyle({ flexWrap: "wrap" });
  });

  it("keeps the tags on one line in fixed rows", async () => {
    // Given a fixed-row table
    const style = getTableStyles({ rowHeight: "fixed" });
    // When rendered with several tags
    const r = await render(<GridTable style={style} columns={columns()} rows={rowsWith(threeTags)} />);
    // Then the tags don't wrap
    expect(r.tagsCell).toHaveStyle({ flexWrap: "nowrap" });
  });

  it("collapses tags past max into a +N tag", async () => {
    // Given a column showing at most two tags
    const r = await render(<GridTable columns={columns({ max: 2 })} rows={rowsWith(threeTags)} />);
    // Then the first two show, and the third collapses into "+1"
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tag_1).toHaveTextContent("Bath");
    expect(r.queryByText("Garage")).toBeNull();
    expect(r.tagsCell_more).toHaveTextContent("+1");
  });

  it("does not show a +N tag when the tags fit within max", async () => {
    // Given a max larger than the number of tags
    const r = await render(<GridTable columns={columns({ max: 3 })} rows={rowsWith(threeTags)} />);
    // Then every tag shows and there's no "+N"
    expect(r.tag_2).toHaveTextContent("Garage");
    expect(r.query.tagsCell_more).toBeNull();
  });

  it("always shows at least one tag when max is below 1", async () => {
    // Given a max of 0
    const r = await render(<GridTable columns={columns({ max: 0 })} rows={rowsWith(threeTags)} />);
    // Then the first tag still shows, with the rest as "+2"
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tagsCell_more).toHaveTextContent("+2");
  });

  it("shows the table's empty cell when there are no tags", async () => {
    // Given a row with no tags
    const r = await render(<GridTable columns={columns()} rows={rowsWith([])} />);
    // Then the cell shows "-"
    expect(cell(r, 1, 0)).toHaveTextContent(/^-$/);
    expect(r.query.tagsCell).toBeNull();
  });

  it("uses the joined tag text as the cell's value, including tags hidden by max", () => {
    // When building a tags cell that hides some tags, one of them AI
    const content = tagsCell(["Kitchen", { text: "Bath", aiMode: true }, "Garage"], { max: 1 });
    // Then every tag's text drives sorting, filtering and CSV
    expect(content.value).toBe("Kitchen, Bath, Garage");
  });

  it("shows repeated tags once, keeping the first", async () => {
    // Given a list that repeats "Kitchen", the second time as AI
    const tags = ["Kitchen", "Bath", { text: "Kitchen", aiMode: true }, "Garage"];
    const r = await render(<GridTable columns={columns({ max: 2 })} rows={rowsWith(tags)} />);
    // Then "Kitchen" shows once, as the first (non-AI) tag
    expect(r.tag_0).toHaveTextContent("Kitchen");
    expect(r.tag_0).toHaveStyle({ borderColor: Palette.Gray300 });
    // And "+N" and the value count it once
    expect(r.tagsCell_more).toHaveTextContent("+1");
    expect(tagsCell(tags).value).toBe("Kitchen, Bath, Garage");
  });

  it("has no value for an empty list", () => {
    // When building a tags cell with no tags
    const content = tagsCell([]);
    // Then there's nothing to sort or filter on
    expect(content.value).toBeUndefined();
  });

  it("passes the common options through to the cell", () => {
    // Given the common options
    const opts = { sticky: "left", colspan: 2, tooltip: "Tip", css: Css.bgRed100.$ } as const;
    // When building a tags cell with them
    const content = tagsCell(threeTags, { ...opts, max: 1 });
    // Then the cell keeps them, without leaking `max`
    expect(content).toMatchObject(opts);
    expect(content).not.toHaveProperty("max");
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

    it("only allows variant and type on a single tag", () => {
      // @ts-expect-error a list is always secondary
      tagsCell([{ text: "Draft", variant: "primary" }]);
      // @ts-expect-error `type` needs `variant: "primary"`; secondary tags only have `aiMode`
      tagsCell({ text: "Draft", type: "info" });
      // @ts-expect-error there's nothing to collapse behind "+N" for a single tag
      tagsCell("Kitchen", { max: 1 });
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

function columns(opts: TagsCellOpts = {}): GridColumn<Row>[] {
  return [{ header: "Tags", data: ({ tags }) => tagsCell(tags, opts) }];
}

function rowsWith(tags: TagsCellTag[]): GridDataRow<Row>[] {
  return [simpleHeader, { kind: "data", id: "1", data: { tags } }];
}
