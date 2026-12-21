import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuMultiSelectField } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import {
  FieldFrame,
  groupByOptions,
  open,
  optionItems,
  optionTreeItems,
  optionTreeLabel,
} from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";
import { userEvent, within } from "storybook/test";

export default {
  title: "Inputs/Select Fields (new)/Menu Behavior/Multi Selection",
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop") },
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=2828-5144",
    },
  },
} as Meta;

/** A checkbox on each row. The menu stays open while options are toggled. */
export const Menu = newStory(
  () => {
    const [values, setValues] = useState(["cc", "room"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField label="Group by" options={groupByOptions()} values={values} onSelect={setValues} />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** Expanding the row wraps every pill. The row scrolls once it reaches 40% of the menu. */
export const SelectedPillsExpanded = newStory(
  () => {
    const [values, setValues] = useState(["o1", "o2", "o3", "o4", "o5", "o6"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField label="Community" options={optionItems()} values={values} onSelect={setValues} />
      </FieldFrame>
    );
  },
  {
    play: async (context) => {
      open("community")(context);
      await userEvent.click(await within(document.body).findByTestId("community_selections_toggle"));
    },
  },
);

/** Options with `children` become a tree. Groups holding a selection open expanded, with a partial check on the parent. Other groups start collapsed. */
export const NestedMenu = newStory(() => <NestedField initial={["spkr-109", "o8", "o9"]} />, {
  play: open("options"),
});

/** Searching a code that isn't in the name still finds the group, and keeps its children. */
export const NestedSearch = newStory(() => <NestedField />, {
  play: async (context) => {
    open("options")(context);
    await userEvent.type(await within(document.body).findByTestId("options_search"), "cabdin");
  },
});

function NestedField(props: { initial?: string[] }) {
  const [values, setValues] = useState(props.initial ?? []);
  return (
    <FieldFrame>
      <MenuMultiSelectField
        label="Options"
        options={optionTreeItems()}
        values={values}
        onSelect={setValues}
        getOptionMenuLabel={optionTreeLabel}
        getOptionSearchText={(option) => option.code ?? []}
      />
    </FieldFrame>
  );
}
