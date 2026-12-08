import { EntityLockup } from "src/components/EntityLockup";
import { render } from "src/utils/rtl";

describe("EntityLockup", () => {
  it("renders the image, title and description", async () => {
    // Given a lockup with a description
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" description="French door" />);
    // Then it shows the image, title and description
    expect(r.entityLockup_image).toHaveAttribute("src", "fridge.jpeg");
    expect(r.entityLockup_image).toHaveAttribute("alt", "Refrigerator");
    expect(r.entityLockup_title).toHaveTextContent("Refrigerator");
    expect(r.entityLockup_description).toHaveTextContent("French door");
  });

  it("omits the description and right content when not provided", async () => {
    // Given a lockup with only a title
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" />);
    // Then neither the description nor the right content is rendered
    expect(r.query.entityLockup_description).not.toBeInTheDocument();
    expect(r.query.entityLockup_right).not.toBeInTheDocument();
  });

  it("renders right content", async () => {
    // Given right content
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" right="+ $10.00" />);
    // Then it is shown
    expect(r.entityLockup_right).toHaveTextContent("+ $10.00");
  });

  it("renders the eyebrow above the title", async () => {
    // Given a lockup with an eyebrow
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" eyebrow="Lenox" title="Holiday Lighting" />);
    // Then the eyebrow comes before the title
    expect(r.entityLockup_eyebrow).toHaveTextContent("Lenox");
    expect(r.entityLockup_eyebrow.compareDocumentPosition(r.entityLockup_title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("omits the eyebrow when not provided", async () => {
    // Given a lockup with only a title
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" />);
    // Then the eyebrow is not rendered
    expect(r.query.entityLockup_eyebrow).not.toBeInTheDocument();
  });

  it("has no border by default", async () => {
    // Given a lockup without bordered
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" />);
    // Then it has no border
    expect(r.entityLockup).not.toHaveStyle({ borderStyle: "solid" });
  });

  it("can be bordered", async () => {
    // Given a bordered lockup
    // When rendered
    const r = await render(<EntityLockup bordered imgSrc="fridge.jpeg" title="Refrigerator" />);
    // Then it has a rounded border and is still a container for the compact layout
    expect(r.entityLockup).toHaveStyle({
      borderStyle: "solid",
      borderWidth: "1px",
      borderRadius: "8px",
      containerType: "inline-size",
    });
  });

  it("is a container for the compact layout", async () => {
    // Given a lockup
    // When rendered
    const r = await render(<EntityLockup imgSrc="fridge.jpeg" title="Refrigerator" />);
    // Then its children can query its width
    expect(r.entityLockup).toHaveStyle({ containerType: "inline-size", containerName: "entityLockup" });
  });
});
