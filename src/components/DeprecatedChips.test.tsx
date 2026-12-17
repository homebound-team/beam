import { DeprecatedChips } from "src/components/DeprecatedChips";
import { render } from "src/utils/rtl";

describe("DeprecatedChips", () => {
  const values = [
    { text: "123", title: "tooltip" },
    { text: "abc", title: "" },
  ];

  it("renders", async () => {
    const r = await render(<DeprecatedChips values={values} />);

    expect(r.chip_0.textContent).toBe("123");
    expect(r.chip_1.textContent).toBe("abc");
    expect(r.chip_tooltip).toHaveAttribute("title", "tooltip");
    expect(r.chip_0).toHaveStyle({ minHeight: "24px" });
  });

  it("can set compact to change size", async () => {
    const r = await render(<DeprecatedChips values={values} compact />);

    expect(r.chip_0).toHaveStyle({ minHeight: "20px" });
  });
});
