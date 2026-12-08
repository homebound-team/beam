import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuSelectField } from "src/inputs/MenuSelectField/MenuSelectField";
import { FieldFrame, open, optionItems } from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Inputs/Select Fields (new)/Menu Behavior",
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop", "mobile1") },
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=2828-5144",
    },
  },
} as Meta;

/** The menu opens upward when the field sits at the bottom of the viewport. */
export const FlipsUpward = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>();
    return (
      <FieldFrame pin="end">
        <MenuSelectField label="Location" options={optionItems()} value={value} onSelect={setValue} />
      </FieldFrame>
    );
  },
  { play: open("location") },
);
