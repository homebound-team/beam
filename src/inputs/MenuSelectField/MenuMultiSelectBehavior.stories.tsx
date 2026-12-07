import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuMultiSelectField } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import { FieldFrame, groupByOptions, open, optionItems } from "src/inputs/MenuSelectField/storyHelpers";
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
