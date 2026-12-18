import { render } from "@homebound/rtl-utils";
import { DeprecatedToggleChipGroup } from "src/inputs/DeprecatedToggleChipGroup";

describe("DeprecatedToggleChipGroup", () => {
  it("adds test ids", async () => {
    const options = [
      { label: "Bahamas", value: "m:1" },
      { label: "Southern California", value: "m:2" },
      { label: "Northern California", value: "m:3" },
    ];
    const r = await render(
      <DeprecatedToggleChipGroup
        label="Market"
        options={options}
        values={["m:2"]}
        onChange={() => {}}
        data-testid="market"
      />,
    );
    expect(r.market_m1).toHaveAttribute("data-selected", "false");
    expect(r.market_m2).toHaveAttribute("data-selected", "true");
  });

  it("shows tooltip via an info icon beside the label", async () => {
    const r = await render(
      <DeprecatedToggleChipGroup
        label="Market"
        tooltip="What this field is for"
        options={[{ label: "Bahamas", value: "m:1" }]}
        values={[]}
        onChange={() => {}}
        data-testid="market"
      />,
    );
    expect(r.market_label_tooltip).toHaveAttribute("title", "What this field is for");
  });

  it("supports disabled options with tooltips", async () => {
    const options = [
      { label: "Bahamas", value: "m:1" },
      { label: "Southern California", value: "m:2", disabled: true },
      { label: "Northern California", value: "m:3", disabled: "No data" },
    ];
    const r = await render(
      <DeprecatedToggleChipGroup
        label="Market"
        options={options}
        values={["m:2"]}
        onChange={() => {}}
        data-testid="market"
      />,
    );

    expect(r.market_m2).toHaveAttribute("data-disabled", "true");

    expect(r.market_m3).toHaveAttribute("data-disabled", "true");
    expect(r.market_m3_tooltip).toHaveAttribute("title", "No data");
  });

  it("supports readonly options", async () => {
    const options = [
      { label: "Bahamas", value: "m:1" },
      { label: "Southern California", value: "m:2" },
      { label: "Northern California", value: "m:3" },
    ];
    const r = await render(
      <DeprecatedToggleChipGroup
        label="Market"
        options={options}
        values={["m:2"]}
        onChange={() => {}}
        data-testid="market"
        readonly
      />,
    );
    expect(r.getByLabelText("Southern California")).toHaveAttribute("aria-readonly", "true");
  });
});
