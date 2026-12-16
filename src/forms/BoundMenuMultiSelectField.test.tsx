import { createObjectState, type ObjectConfig } from "@homebound/form-state";
import { BoundMenuMultiSelectField, type BoundMenuMultiSelectFieldProps } from "src/forms/BoundMenuMultiSelectField";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";
import { render, select } from "src/utils/rtl";
import { vi } from "vitest";

describe("BoundMenuMultiSelectField", () => {
  it("binds multiple values to the field", async () => {
    // Given a form with a multi-value field
    const formState = createObjectState(formConfig(), {});
    const r = await render(<BoundMenuMultiSelectField field={formState.colorIds} options={colors()} />);
    // When selecting two options
    select(r.colorIds, ["Red", "Blue"]);
    // Then the field holds both values
    expect(formState.colorIds.value).toEqual(["r", "b"]);
    expect(r.colorIds_count).toHaveTextContent("2");
  });

  it("binds every selected node to the field for nested options", async () => {
    // Given a form with a multi-value field and nested options
    const formState = createObjectState(formConfig(), {});
    const r = await render(<BoundMenuMultiSelectField field={formState.sportIds} options={sports()} />);
    // When selecting a parent
    select(r.sportIds, "Basketball");
    // Then the field holds the parent and its children
    expect(formState.sportIds.value).toEqual(["basketball", "nba", "wnba"]);
  });

  it("passes the selection buckets to a custom onSelect for nested options", async () => {
    // Given a custom onSelect that stores only the leaves
    const formState = createObjectState(formConfig(), {});
    const onSelect = vi.fn<NonNullable<BoundMenuMultiSelectFieldProps<Sport, string>["onSelect"]>>(
      (_values, _opts, selection) => formState.sportIds.set(selection.leaf.values),
    );
    const r = await render(
      <BoundMenuMultiSelectField field={formState.sportIds} options={sports()} onSelect={onSelect} />,
    );
    // When selecting a parent
    select(r.sportIds, "Basketball");
    // Then the field holds the leaves and onSelect receives the full selection buckets
    const nba = { id: "nba", name: "NBA" };
    const wnba = { id: "wnba", name: "WNBA" };
    const basketball = { id: "basketball", name: "Basketball", children: [nba, wnba] };
    expect(formState.sportIds.value).toEqual(["nba", "wnba"]);
    expect(onSelect).toHaveBeenLastCalledWith(["basketball", "nba", "wnba"], [basketball, nba, wnba], {
      all: { values: ["basketball", "nba", "wnba"], options: [basketball, nba, wnba] },
      leaf: { values: ["nba", "wnba"], options: [nba, wnba] },
      root: { values: ["basketball"], options: [basketball] },
    });
  });
});

type FormValue = { colorIds?: string[] | null; sportIds?: string[] | null };
type Sport = { id: string; name: string };

function formConfig(): ObjectConfig<FormValue> {
  return { colorIds: { type: "value" }, sportIds: { type: "value" } };
}

function colors() {
  return [
    { id: "r", name: "Red" },
    { id: "b", name: "Blue" },
  ];
}

function sports(): NestedOption<Sport>[] {
  return [
    {
      id: "basketball",
      name: "Basketball",
      children: [
        { id: "nba", name: "NBA" },
        { id: "wnba", name: "WNBA" },
      ],
    },
    { id: "golf", name: "Golf" },
  ];
}
