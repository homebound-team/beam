import { render } from "@homebound/rtl-utils";
import { Tag } from "src/components/Tag";
import { Css, Palette } from "src/Css";

describe("Tag", () => {
  it("renders", async () => {
    const r = await render(<Tag text="test" data-testid="testTag" />);
    expect(r.testTag.textContent).toBe("test");
  });

  it("can apply margin changes via xss", async () => {
    const r = await render(<Tag text="test" data-testid="testTag" xss={Css.mt1.$} />);
    expect(r.testTag).toHaveStyle({ marginTop: "calc(var(--t-spacing) * 1)" });
  });

  it("renders with icon", async () => {
    const r = await render(<Tag text="text" icon="infoCircle" />);
    const iconElement = r.container.querySelector(`[data-icon="infoCircle"]`)!;
    expect(iconElement).toBeInTheDocument();
  });

  it("iconOnly keeps accessible text", async () => {
    // Given an icon-only tag with descriptive text
    const r = await render(<Tag text="Information" icon="infoCircle" iconOnly data-testid="tag" />);

    // Then the text remains in the document for screen readers
    expect(r.getByText("Information")).toBeInTheDocument();
    expect(r.container.querySelector(`[data-icon="infoCircle"]`)).toBeInTheDocument();
  });

  it("iconOnly shows text as tooltip", async () => {
    // Given an icon-only tag
    const r = await render(<Tag text="Information" icon="infoCircle" iconOnly data-testid="tag" />);

    // Then the hidden text is surfaced as a hover tooltip
    expect(r.tag_tooltip).toHaveAttribute("title", "Information");
  });

  it("iconOnly respects preventTooltip", async () => {
    // Given an icon-only tag that opts out of tooltips
    const r = await render(<Tag text="Information" icon="infoCircle" iconOnly preventTooltip data-testid="tag" />);

    // Then no tooltip wrapper is rendered
    expect(r.query.tag_tooltip).toBeNull();
  });

  it("secondary ai tag is outlined in purple", async () => {
    // Given a secondary ai tag
    const r = await render(<Tag text="Secondary Label" variant="secondary" type="ai" data-testid="tag" />);

    expect(r.tag).toHaveStyle({
      color: Palette.Purple800,
      borderColor: Palette.Purple600,
    });
  });

  it("strikethrough type dims the tag and strikes through its text", async () => {
    // Given a secondary strikethrough tag
    const r = await render(<Tag text="TRMCLG0004" variant="secondary" type="strikethrough" data-testid="tag" />);

    // Then it keeps the secondary outline, but is dimmed
    expect(r.tag).toHaveStyle({ borderColor: Palette.Gray300, opacity: "0.5" });

    // And its text is struck through
    expect(r.getByText("TRMCLG0004")).toHaveStyle({ textDecoration: "line-through" });
  });

  it("bold variant uses white text and icon on its dark fill", async () => {
    // Given a bold error tag with an icon
    const r = await render(<Tag text="Missing" type="error" variant="bold" icon="xCircle" data-testid="tag" />);

    // Then the base gray text is replaced with white, on the darker red fill
    expect(r.tag).toHaveStyle({ color: Palette.White, backgroundColor: Palette.Red600 });

    // And the icon is white too
    expect(r.container.querySelector(`[data-icon="xCircle"]`)).toHaveStyle({ fill: Palette.White });
  });

  it("secondary variant does not uppercase text", async () => {
    // Given a secondary tag
    const r = await render(<Tag text="Secondary Label" variant="secondary" data-testid="tag" />);

    // Then text is not transformed to uppercase
    expect(r.tag).not.toHaveStyle({ textTransform: "uppercase" });
  });

  it("renders custom tooltip", async () => {
    // Given a tag with a custom tooltip
    const r = await render(<Tag text="Status" tooltip="Custom tooltip" />);

    // Then the custom tooltip is rendered
    expect(r.tag_tooltip).toHaveAttribute("title", "Custom tooltip");
  });

  it("custom tooltip overrides iconOnly text tooltip", async () => {
    // Given an icon-only tag with a custom tooltip
    const r = await render(<Tag text="Information" icon="infoCircle" iconOnly tooltip="More details" />);

    // Then the custom tooltip is used instead of the text
    expect(r.tag_tooltip).toHaveAttribute("title", "More details");
  });

  it("custom tooltip respects preventTooltip", async () => {
    // Given a tag with a custom tooltip and preventTooltip
    const r = await render(<Tag text="Status" tooltip="Custom tooltip" preventTooltip />);

    // Then no tooltip wrapper is rendered
    expect(r.query.tag_tooltip).toBeNull();
  });
});
