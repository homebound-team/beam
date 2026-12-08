import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuSelectField } from "src/inputs/MenuSelectField/MenuSelectField";
import { FieldFrame, groupByOptions, locationOptions, open } from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Inputs/Select Fields (new)/Menu Behavior/Single Selection",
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

/** A check on the selected row. Choosing an option closes the menu. */
export const Menu = newStory(() => <SingleField initial="cc" />, { play: open("groupBy") });

/** A nested list with search. The trigger shows the path, and the selected row has a check. */
export const Hierarchy = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>("drench");
    return (
      <FieldFrame>
        <MenuSelectField label="Location" options={locationOptions()} value={value} onSelect={setValue} />
      </FieldFrame>
    );
  },
  { play: open("location") },
);

function SingleField(props: { initial?: string }) {
  const [value, setValue] = useState(props.initial);
  return (
    <FieldFrame>
      <MenuSelectField label="Group by" options={groupByOptions()} value={value} onSelect={setValue} />
    </FieldFrame>
  );
}
