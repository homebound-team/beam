import { TagGroup } from "src/components/TagGroup";
import { hoverTooltip, render } from "src/utils/rtl";

describe("TagGroup", () => {
  it("renders all tags when maxTags is omitted", async () => {
    // Given a tag group with more than 5 tags and no maxTags prop
    const tags = createTags(7);

    // When rendered
    const r = await render(<TagGroup tags={tags} />);

    // Then all tags render and no overflow indicator is shown
    expect(r.tagGroup).toHaveTextContent("Tag 1Tag 2Tag 3Tag 4Tag 5Tag 6Tag 7");
    expect(r.query.tagGroup_overflow).toBeNull();
  });

  it("renders every tag when two share the same text", async () => {
    // Given two tags with the same text
    const r = await render(<TagGroup tags={[{ text: "Dup" }, { text: "Dup" }]} />);

    // Then both tags render
    expect(r.tagGroup).toHaveTextContent("DupDup");
  });

  it("shows up to 5 tags without truncating when maxTags is true", async () => {
    // Given 5 tags with default maxTags (limit 4, avoids hiding a single tag for "+ 1")
    const tags = createTags(5);

    // When rendered
    const r = await render(<TagGroup tags={tags} maxTags />);

    // Then all 5 tags render with no overflow indicator
    expect(r.tagGroup).toHaveTextContent("Tag 1Tag 2Tag 3Tag 4Tag 5");
    expect(r.query.tagGroup_overflow).toBeNull();
  });

  it("truncates to 4 tags and shows + 2 when 6 tags are passed with maxTags={true}", async () => {
    // Given 6 tags with default maxTags
    const tags = createTags(6);

    // When rendered
    const r = await render(<TagGroup tags={tags} maxTags />);

    // Then the first 4 tags render and the remaining 2 collapse into "+ 2"
    expect(r.tagGroup).toHaveTextContent("Tag 1");
    expect(r.tagGroup).toHaveTextContent("Tag 4");
    expect(r.tagGroup).not.toHaveTextContent("Tag 5");
    expect(r.tagGroup).not.toHaveTextContent("Tag 6");
    expect(r.tagGroup_overflow).toHaveTextContent("+ 2");
  });

  it("does not truncate at custom maxTags + 1", async () => {
    // Given 7 tags with maxTags={6} (limit + 1 = 7, so no "+ 1" overflow)
    const r = await render(<TagGroup tags={createTags(7)} maxTags={6} />);

    // Then all 7 tags render without overflow
    expect(r.query.tagGroup_overflow).toBeNull();
    expect(r.tagGroup).toHaveTextContent("Tag 7");
  });

  it("truncates to custom numeric maxTags when more than limit + 1 tags exist", async () => {
    // Given 8 tags with maxTags={6}
    const r = await render(<TagGroup tags={createTags(8)} maxTags={6} />);

    // Then 6 tags render and 2 collapse into "+ 2"
    expect(r.tagGroup).toHaveTextContent("Tag 6");
    expect(r.tagGroup).not.toHaveTextContent("Tag 7");
    expect(r.tagGroup_overflow).toHaveTextContent("+ 2");
  });

  it("lists remaining tags in a tooltip when hovering + N", async () => {
    // Given 7 tags truncated with maxTags={true}
    const r = await render(<TagGroup tags={createTags(7)} maxTags />);

    // When hovering the "+ 3" overflow indicator
    const tooltip = await hoverTooltip(r.tagGroup_overflowTooltip);

    // Then the tooltip lists each remaining tag
    expect(tooltip).toHaveTextContent("Tag 5Tag 6Tag 7");
  });

  it("keeps the overflow tooltip when 9 tags are hidden", async () => {
    // Given 13 tags with maxTags={true} (4 shown, 9 hidden)
    const r = await render(<TagGroup tags={createTags(13)} maxTags />);

    // Then "+ 9" still has a tooltip wrapper
    expect(r.tagGroup_overflow).toHaveTextContent("+ 9");
    expect(r.tagGroup_overflowTooltip).toBeInTheDocument();
  });

  it("omits the overflow tooltip when 10 or more tags are hidden", async () => {
    // Given 14 tags with maxTags={true} (4 shown, 10 hidden)
    const r = await render(<TagGroup tags={createTags(14)} maxTags />);

    // Then "+ 10" renders without a tooltip wrapper
    expect(r.tagGroup_overflow).toHaveTextContent("+ 10");
    expect(r.query.tagGroup_overflowTooltip).toBeNull();
  });
});

function createTags(count: number) {
  return Array.from({ length: count }, (_, idx) => ({ text: `Tag ${idx + 1}` }));
}
