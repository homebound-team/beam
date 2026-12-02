import { SelectedOptionPill } from "src/components/Pills/SelectedOptionPill/SelectedOptionPill";
import { click, render } from "src/utils/rtl";
import { vi } from "vitest";

describe("SelectedOptionPill", () => {
  it("renders value and helperText", async () => {
    // Given a pill with value and helper text
    // When rendered
    const r = await render(
      <SelectedOptionPill value="CEILBEAM01 Faux Ceiling Beams" helperText="Sources: Page 3" onRemove={() => {}} />,
    );
    // Then both are shown
    expect(r.selectedOptionPill_value).toHaveTextContent("CEILBEAM01 Faux Ceiling Beams");
    expect(r.selectedOptionPill_helperText).toHaveTextContent("Sources: Page 3");
  });

  it("omits the helperText slot when unset", async () => {
    // Given a pill without helperText
    // When rendered
    const r = await render(<SelectedOptionPill value="Option" onRemove={() => {}} />);
    // Then the caption is not in the document
    expect(r.query.selectedOptionPill_helperText).toBeNull();
  });

  it("calls onRemove when the remove button is clicked", async () => {
    // Given a pill with an onRemove handler
    const onRemove = vi.fn();
    const r = await render(<SelectedOptionPill value="Option" onRemove={onRemove} />);
    // When the remove control is clicked
    click(r.selectedOptionPill_remove);
    // Then onRemove is called
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("omits the remove button when disabled", async () => {
    // Given a disabled pill
    // When rendered
    const r = await render(<SelectedOptionPill value="Option" onRemove={() => {}} disabled />);
    // Then the remove control is not in the document
    expect(r.query.selectedOptionPill_remove).toBeNull();
  });

  describe("onIgnore", () => {
    it("shows Ignore instead of the remove button", async () => {
      // Given a pill for a value the AI would remove
      // When rendered
      const r = await render(<SelectedOptionPill value="Option" onIgnore={() => {}} />);
      // Then Ignore is shown and the remove control is not
      expect(r.selectedOptionPill_ignore).toBeInTheDocument();
      expect(r.query.selectedOptionPill_remove).toBeNull();
    });

    it("calls onIgnore when Ignore is clicked", async () => {
      // Given a pill with an onIgnore handler
      const onIgnore = vi.fn();
      const r = await render(<SelectedOptionPill value="Option" onIgnore={onIgnore} />);
      // When Ignore is clicked
      click(r.selectedOptionPill_ignore);
      // Then onIgnore is called
      expect(onIgnore).toHaveBeenCalledTimes(1);
    });

    it("omits Ignore when disabled", async () => {
      // Given a disabled pill for a removed value
      // When rendered
      const r = await render(<SelectedOptionPill value="Option" onIgnore={() => {}} disabled />);
      // Then Ignore is not in the document
      expect(r.query.selectedOptionPill_ignore).toBeNull();
    });
  });
});
